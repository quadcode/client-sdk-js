import {ClientSdk, InvalidProfitPercentError, SsidAuthMethod, WsConnectionStateEnum} from "../src";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import WS from "vitest-websocket-mock";
import {randomInt, safeJsonParse, uuid} from "./utils/utils";
import {Client} from "mock-socket";

vi.mock('isomorphic-ws', async () => {
    const {WebSocket} = await import('mock-socket');
    return {default: WebSocket, WebSocket};
});

const BLITZ_ACTIVE_ID = 76
const TURBO_ACTIVE_ID = 1
const BINARY_ACTIVE_ID = 2
const OTHER_BLITZ_ACTIVE_ID = 77

// Commission the broker applies to the current session's trading group.
let groupCommission = 18

function active(id: number, commission: number, special: Record<string, unknown> = {}) {
    const now = Math.trunc(Date.now() / 1000)
    return {
        id,
        name: `front.active-${id}`,
        ticker: `ACTIVE${id}`,
        is_suspended: false,
        deadtime: 5,
        buyback_deadtime: 5,
        is_buyback: false,
        schedule: [[now - 3600, now + 86400]],
        option: {
            count: 3,
            expiration_times: [60, 300],
            profit: {commission},
            special,
        },
    }
}

function initializationData(commission: number) {
    return {
        blitz: {actives: {[BLITZ_ACTIVE_ID]: active(BLITZ_ACTIVE_ID, commission), [OTHER_BLITZ_ACTIVE_ID]: active(OTHER_BLITZ_ACTIVE_ID, commission)}},
        turbo: {actives: {[TURBO_ACTIVE_ID]: active(TURBO_ACTIVE_ID, commission)}},
        binary: {
            actives: {
                [BINARY_ACTIVE_ID]: active(BINARY_ACTIVE_ID, commission, {
                    [Math.trunc(Date.now() / 1000) + 7 * 86400]: {title: 'front.W1', enabled: true},
                }),
            },
        },
        currency: 'USD',
        is_buyback: 1,
        groups: {},
    }
}

function pushParamsChanged(socket: Client, family: string, activeId: number, value: number) {
    socket.send(JSON.stringify({
        microserviceName: 'trading-settings',
        name: `${family}-trading-group-params-changed`,
        msg: {[`${family}_trading_group_id`]: '191_0', active_id: activeId, commissions: {value}},
    }))
}

describe('Blitz/Turbo/Binary options follow the session trading group', () => {
    let server: WS
    let sdk: ClientSdk
    let socket: Client
    let initDataVersions: string[]
    let subscribeNames: string[]
    let openOptionBodies: any[]
    // When set, v4 init-data replies are handed to the test instead of being sent immediately.
    let holdInitData: ((send: () => void, fail: () => void) => void) | undefined

    beforeEach(() => {
        groupCommission = 18
        initDataVersions = []
        subscribeNames = []
        openOptionBodies = []
        holdInitData = undefined
        server = new WS("ws://localhost:1234", {jsonProtocol: false})

        server.on('connection', s => {
            socket = s;
            (s as any).terminate = s.close.bind(s)
            s.on('message', raw => {
                const msg = typeof raw === 'string' ? safeJsonParse(raw) : raw
                const reply = (body: any, extra: any = {}) => s.send(JSON.stringify({request_id: msg.request_id, ...extra, msg: body}))

                if (msg.name === 'authenticate') {
                    s.send(JSON.stringify({name: 'authenticated', msg: true, client_session_id: uuid(), request_id: msg.request_id}))
                    s.send(JSON.stringify({name: 'timeSync', msg: Date.now()}))
                    return
                }
                if (msg.name === 'setOptions') return reply({success: true})
                if (msg.name === 'subscribeMessage' || msg.name === 'unsubscribeMessage') {
                    if (msg.name === 'subscribeMessage') subscribeNames.push(msg.msg.name)
                    return reply({success: true})
                }
                switch (msg?.msg?.name) {
                    case 'features.get-features':
                        return reply({features: []})
                    case 'core.get-profile':
                        return reply({result: {user_id: randomInt(1, 10000000), first_name: 'x', last_name: 'y'}})
                    case 'binary-options.get-initialization-data':
                    {
                        initDataVersions.push(msg.msg.version)
                        // v3 is not personalised: it never reflects the session's trading group.
                        // The snapshot is taken when the request arrives.
                        const data = initializationData(msg.msg.version === '4.0' ? groupCommission : 25)
                        const send = () => reply(data, {name: 'initialization-data'})
                        const fail = () => reply({message: 'internal error'}, {name: 'initialization-data', status: 5000})
                        if (msg.msg.version === '4.0' && holdInitData) {
                            return holdInitData(send, fail)
                        }
                        return send()
                    }
                    case 'binary-options.open-option': {
                        const body = msg.msg.body
                        openOptionBodies.push(body)
                        if (body.profit_percent !== 100 - groupCommission) {
                            return reply({
                                message: 'The option has not been purchased because of the profit rate change.',
                                result: {actual_commission: {active_id: body.active_id, commission: groupCommission, option_type: body.option_type_id}, request_id: null},
                            }, {name: 'option', status: 4117})
                        }
                        return reply({
                            id: randomInt(1, 1e9), active_id: body.active_id, direction: body.direction,
                            price: body.price, profit_income: 100 + body.profit_percent, expired: body.expired,
                            created: Math.trunc(Date.now() / 1000), user_balance_id: body.user_balance_id,
                            expiration_size: body.expiration_size, option_type_id: body.option_type_id,
                        }, {name: 'option', status: 2000})
                    }
                }
            })
        })
    })

    afterEach(async () => {
        await sdk.shutdown()
        WS.clean()
    })

    const balance = {id: 1} as any

    it('loads personalised init-data v4 and subscribes to trading group changes', async () => {
        sdk = await ClientSdk.create("ws://localhost:1234", 82, new SsidAuthMethod("ssid"))
        const blitz = await sdk.blitzOptions()

        expect(initDataVersions).toEqual(['4.0'])
        await vi.waitFor(() => expect(subscribeNames).toContain('trading-settings.blitz-option-trading-group-params-changed'), {timeout: 3000})
        expect(blitz.getActive(BLITZ_ACTIVE_ID).profitPercent()).eq(82)

        await blitz.buy(blitz.getActive(BLITZ_ACTIVE_ID), 'call' as any, 300, 2, balance)
        expect(openOptionBodies.at(-1).profit_percent).eq(82)
    })

    it('applies a pushed commission to the active and the next order', async () => {
        sdk = await ClientSdk.create("ws://localhost:1234", 82, new SsidAuthMethod("ssid"))
        const blitz = await sdk.blitzOptions()
        const blitzActive = blitz.getActive(BLITZ_ACTIVE_ID)

        groupCommission = 12
        pushParamsChanged(socket, 'blitz-option', BLITZ_ACTIVE_ID, 12)
        await vi.waitFor(() => expect(blitzActive.profitPercent()).eq(88), {timeout: 3000})

        await blitz.buy(blitzActive, 'put' as any, 300, 2, balance)
        expect(openOptionBodies.at(-1).profit_percent).eq(88)
    })

    it('updates turbo instruments generated before the push', async () => {
        sdk = await ClientSdk.create("ws://localhost:1234", 82, new SsidAuthMethod("ssid"))
        const turbo = await sdk.turboOptions()
        const turboActive = turbo.getActive(TURBO_ACTIVE_ID)
        const instruments = await turboActive.instruments()
        const [instrument] = instruments.getAvailableForBuyAt(new Date())
        expect(instrument.profitPercent()).eq(82)

        groupCommission = 15
        pushParamsChanged(socket, 'turbo-option', TURBO_ACTIVE_ID, 15)
        await vi.waitFor(() => expect(instrument.profitPercent()).eq(85), {timeout: 3000})

        await turbo.buy(instrument, 'call' as any, 2, balance)
        expect(openOptionBodies.at(-1).profit_percent).eq(85)
    })

    it('re-reads init-data after a reconnect into another trading group before buying', async () => {
        sdk = await ClientSdk.create("ws://localhost:1234", 82, new SsidAuthMethod("ssid"))
        const blitz = await sdk.blitzOptions()
        const blitzActive = blitz.getActive(BLITZ_ACTIVE_ID)

        // The new session belongs to another trading group.
        groupCommission = 15
        socket.close()

        await vi.waitFor(() => expect(initDataVersions.length).eq(2), {timeout: 5000})
        await vi.waitFor(() => expect(blitzActive.profitPercent()).eq(85), {timeout: 3000})
        expect(initDataVersions).toEqual(['4.0', '4.0'])

        await blitz.buy(blitzActive, 'call' as any, 300, 2, balance)
        expect(openOptionBodies.at(-1).profit_percent).eq(85)
    })

    it('rejects with InvalidProfitPercentError and keeps the reported commission (no retry)', async () => {
        sdk = await ClientSdk.create("ws://localhost:1234", 82, new SsidAuthMethod("ssid"))
        const blitz = await sdk.blitzOptions()
        const blitzActive = blitz.getActive(BLITZ_ACTIVE_ID)

        // Commission changed on the broker side and the push was lost.
        groupCommission = 10

        const error = await blitz.buy(blitzActive, 'call' as any, 300, 2, balance).catch((e) => e)
        expect(error).toBeInstanceOf(InvalidProfitPercentError)
        expect(error.status).eq(4117)
        expect(error.actualProfitPercent()).eq(90)
        expect(openOptionBodies.length, 'the SDK must not resend the order').eq(1)
        expect(blitzActive.profitPercent()).eq(90)
    })

    it('buy() issued from the Connected callback waits for the post-reconnect re-read', async () => {
        sdk = await ClientSdk.create("ws://localhost:1234", 82, new SsidAuthMethod("ssid"))
        const blitz = await sdk.blitzOptions()
        const blitzActive = blitz.getActive(BLITZ_ACTIVE_ID)
        const ordersBefore = openOptionBodies.length

        let release: (() => void) | undefined
        holdInitData = (send) => {
            release = send
        }
        let buyPromise: Promise<any> | undefined
        const wsState = await sdk.wsConnectionState()
        wsState.subscribeOnStateChanged((state) => {
            if (state === WsConnectionStateEnum.Connected && !buyPromise) {
                buyPromise = blitz.buy(blitzActive, 'call' as any, 300, 2, balance)
            }
        })

        groupCommission = 15
        socket.close()

        await vi.waitFor(() => expect(buyPromise).toBeDefined(), {timeout: 5000})
        await vi.waitFor(() => expect(release).toBeDefined(), {timeout: 3000})
        await new Promise((r) => setTimeout(r, 200))
        expect(openOptionBodies.length, 'the order must wait for the re-read').eq(ordersBefore)

        release!()
        await buyPromise
        expect(openOptionBodies.length).eq(ordersBefore + 1)
        expect(openOptionBodies.at(-1).profit_percent).eq(85)
    })

    it('retries a failed post-reconnect re-read', async () => {
        sdk = await ClientSdk.create("ws://localhost:1234", 82, new SsidAuthMethod("ssid"))
        const blitz = await sdk.blitzOptions()
        const blitzActive = blitz.getActive(BLITZ_ACTIVE_ID)

        let failures = 0
        holdInitData = (send, fail) => {
            if (failures++ === 0) {
                fail()
            } else {
                send()
            }
        }
        groupCommission = 15
        socket.close()

        await vi.waitFor(() => expect(blitzActive.profitPercent()).eq(85), {timeout: 6000})
        expect(failures).toBeGreaterThanOrEqual(2)
    })

    it('a 4117 re-reads the whole snapshot', async () => {
        sdk = await ClientSdk.create("ws://localhost:1234", 82, new SsidAuthMethod("ssid"))
        const blitz = await sdk.blitzOptions()
        const reads = initDataVersions.length

        groupCommission = 10
        const error = await blitz.buy(blitz.getActive(BLITZ_ACTIVE_ID), 'call' as any, 300, 2, balance).catch((e) => e)
        expect(error).toBeInstanceOf(InvalidProfitPercentError)

        await vi.waitFor(() => expect(initDataVersions.length).toBeGreaterThan(reads), {timeout: 3000})
        // Another active of the family, not mentioned by the 4117, is refreshed as well.
        await vi.waitFor(() => expect(blitz.getActive(OTHER_BLITZ_ACTIVE_ID).profitPercent()).eq(90), {timeout: 3000})
    })

    it('keeps a commission pushed during an in-flight re-read and does not delay orders when data is fresh', async () => {
        sdk = await ClientSdk.create("ws://localhost:1234", 82, new SsidAuthMethod("ssid"))
        const blitz = await sdk.blitzOptions()
        const blitzActive = blitz.getActive(BLITZ_ACTIVE_ID)

        let release: (() => void) | undefined
        holdInitData = (send) => {
            release = send
        }
        // A push without a value triggers a re-read; its snapshot still carries commission 18.
        socket.send(JSON.stringify({
            microserviceName: 'trading-settings', name: 'blitz-option-trading-group-params-changed',
            msg: {blitz_option_trading_group_id: '191_0', active_id: BLITZ_ACTIVE_ID, commissions: {}},
        }))
        await vi.waitFor(() => expect(release).toBeDefined(), {timeout: 3000})

        // Not stale: the order goes out right away, without waiting for the re-read.
        await blitz.buy(blitzActive, 'call' as any, 300, 2, balance)
        expect(openOptionBodies.at(-1).profit_percent).eq(82)

        groupCommission = 11
        pushParamsChanged(socket, 'blitz-option', BLITZ_ACTIVE_ID, 11)
        await vi.waitFor(() => expect(blitzActive.profitPercent()).eq(89), {timeout: 3000})

        holdInitData = undefined
        release!()
        await new Promise((r) => setTimeout(r, 200))
        expect(blitzActive.profitPercent(), 'the older snapshot must not revert the pushed commission').eq(89)
    })

    it('binary: regular and special instruments follow pushes and 4117', async () => {
        sdk = await ClientSdk.create("ws://localhost:1234", 82, new SsidAuthMethod("ssid"))
        const binary = await sdk.binaryOptions()
        const binaryActive = binary.getActive(BINARY_ACTIVE_ID)
        const instruments = (await binaryActive.instruments()).getAvailableForBuyAt(new Date())
        const special = instruments.find((i) => i.expirationSize === 'front.W1')
        const regular = instruments.find((i) => typeof i.expirationSize === 'number')
        expect(special, 'special instrument generated').toBeDefined()
        expect(regular!.profitPercent()).eq(82)

        groupCommission = 14
        pushParamsChanged(socket, 'binary-option', BINARY_ACTIVE_ID, 14)
        await vi.waitFor(() => expect(regular!.profitPercent()).eq(86), {timeout: 3000})
        expect(special!.profitPercent()).eq(86)
        await binary.buy(special!, 'call' as any, 2, balance)
        expect(openOptionBodies.at(-1).profit_percent).eq(86)

        // The push was lost: 4117, the reported commission is applied, the order is not resent.
        groupCommission = 9
        const sent = openOptionBodies.length
        const error = await binary.buy(regular!, 'put' as any, 2, balance).catch((e) => e)
        expect(error).toBeInstanceOf(InvalidProfitPercentError)
        expect(openOptionBodies.length).eq(sent + 1)
        expect(regular!.profitPercent()).eq(91)
        await binary.buy(regular!, 'put' as any, 2, balance)
        expect(openOptionBodies.at(-1).profit_percent).eq(91)
    })
})
