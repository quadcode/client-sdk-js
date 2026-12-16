import {ClientSdk, InvalidProfitPercentError, SsidAuthMethod} from "../src";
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

// Commission the broker applies to the current session's trading group.
let groupCommission = 18

function active(id: number, commission: number) {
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
            special: {},
        },
    }
}

function initializationData(commission: number) {
    return {
        blitz: {actives: {[BLITZ_ACTIVE_ID]: active(BLITZ_ACTIVE_ID, commission)}},
        turbo: {actives: {[TURBO_ACTIVE_ID]: active(TURBO_ACTIVE_ID, commission)}},
        binary: {actives: {}},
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

describe('Blitz/Turbo options follow the session trading group', () => {
    let server: WS
    let sdk: ClientSdk
    let socket: Client
    let initDataVersions: string[]
    let subscribeNames: string[]
    let openOptionBodies: any[]

    beforeEach(() => {
        groupCommission = 18
        initDataVersions = []
        subscribeNames = []
        openOptionBodies = []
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
                        initDataVersions.push(msg.msg.version)
                        // v3 is not personalised: it never reflects the session's trading group.
                        return reply(initializationData(msg.msg.version === '4.0' ? groupCommission : 25), {name: 'initialization-data'})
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
})
