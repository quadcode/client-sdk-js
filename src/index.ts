import WebSocket from "isomorphic-ws"

/**
 * This is the entry point of this SDK for your application. Use it to implement the business logic of your application.
 */
export class ClientSdk {
    /**
     * Refreshable user profile class instance.
     */
    public readonly userProfile: UserProfile

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Host extracted from WebSocket URL.
     * @private
     */
    private readonly host: string

    /**
     * WebSocket connection state facade.
     * @private
     */
    private wsConnectionStateFacade: WsConnectionState | undefined
    private wsConnectionStatePromise: Promise<WsConnectionState> | undefined

    /**
     * Balances facade cache.
     * @private
     */
    private balancesFacade: Balances | undefined
    private balancesPromise: Promise<Balances> | undefined

    /**
     * Positions facade cache.
     * @private
     */
    private positionsFacade: Positions | undefined
    private positionsPromise: Promise<Positions> | undefined

    /**
     * Orders facade cache.
     * @private
     */
    private ordersFacade: Orders | undefined
    private ordersPromise: Promise<Orders> | undefined

    /**
     * Quotes facade cache.
     * @private
     */
    private quotesFacade: Quotes | undefined
    private quotesPromise: Promise<Quotes> | undefined

    /**
     *  Actives facade cache.
     *  @private
     */
    private activesFacade: Actives | undefined
    private activesPromise: Promise<Actives> | undefined

    /**
     * Currencies facade cache.
     * @private
     */
    private currenciesFacade: Currencies | undefined
    private currenciesPromise: Promise<Currencies> | undefined

    /**
     * Exchange rates facade cache.
     * @private
     */
    private exchangeRatesFacade: ExchangeRates | undefined
    private exchangeRatesPromise: Promise<ExchangeRates> | undefined

    /**
     * Blitz options facade cache.
     * @private
     */
    private blitzOptionsFacade: BlitzOptions | undefined
    private blitzOptionsPromise: Promise<BlitzOptions> | undefined

    /**
     * Turbo options facade cache.
     * @private
     */
    private turboOptionsFacade: TurboOptions | undefined
    private turboOptionsPromise: Promise<TurboOptions> | undefined

    /**
     * Binary options facade cache.
     * @private
     */
    private binaryOptionsFacade: BinaryOptions | undefined
    private binaryOptionsPromise: Promise<BinaryOptions> | undefined

    /**
     * Digital options facade cache.
     * @private
     */
    private digitalOptionsFacade: DigitalOptions | undefined
    private digitalOptionsPromise: Promise<DigitalOptions> | undefined

    /**
     * Margin forex facade cache.
     * @private
     */
    private marginForexFacade: MarginForex | undefined
    private marginForexPromise: Promise<MarginForex> | undefined

    /**
     * Margin cfd facade cache
     * @private
     */
    private marginCfdFacade: MarginCfd | undefined
    private marginCfdPromise: Promise<MarginCfd> | undefined

    /**
     * Margin crypto facade cache
     * @private
     */
    private marginCryptoFacade: MarginCrypto | undefined
    private marginCryptoPromise: Promise<MarginCrypto> | undefined

    /**
     * Candles facade cache
     * @private
     */
    private candlesFacade: Candles | undefined
    private candlesPromise: Promise<Candles> | undefined

    /**
     * Chats facade cache.
     * @private
     */
    private chatsFacade: Chats | undefined
    private chatsPromise: Promise<Chats> | undefined

    /**
     * Host for static resources.
     * @private
     */
    private readonly staticHost: string = 'https://static.cdnroute.io/files'

    /**
     * Instruments availability cache.
     * @private
     */
    private instrumentsIsAvailable: Map<string, boolean> = new Map<string, boolean>()

    /**
     * Translations facade cache.
     * @private
     */
    private translationsFacade: Translations | undefined
    private translationsPromise: Promise<Translations> | undefined

    /**
     * Real-time chart data layer facade cache.
     * @private
     */
    private realTimeChartDataLayerFacade: Record<number, Record<number, Promise<RealTimeChartDataLayer>>> | undefined

    /**
     * Consistency manager instance.
     * @private
     */
    private candlesConsistencyManagerFacade: CandlesConsistencyManager | undefined
    private candlesConsistencyManagerPromise: Promise<CandlesConsistencyManager> | undefined

    /**
     * Creates instance of class.
     * @param userProfile - Information about the user on whose behalf your application is working.
     * @param wsApiClient - Instance of WebSocket API client.
     * @param options
     * @internal
     * @private
     */
    private constructor(userProfile: UserProfile, wsApiClient: WsApiClient, options?: ClientSDKAdditionalOptions) {
        this.userProfile = userProfile
        this.wsApiClient = wsApiClient
        this.host = options?.host ? this.normalizeHost(options.host) : this.extractHostFromWsUrl(wsApiClient.apiUrl)
        this.staticHost = options?.staticHost || 'https://static.cdnroute.io/files'
    }

    /**
     * Extracts host from WebSocket URL.
     * @param wsUrl - WebSocket URL (e.g. wss://trade.broker.com/echo/websocket)
     * @returns Host without protocol and path (e.g. https://trade.broker.com)
     * @private
     */
    private extractHostFromWsUrl(wsUrl: string): string {
        const url = new URL(wsUrl)
        const host = url.host.replace(/^ws\./, '')
        return `https://${host}`
    }

    private normalizeHost(host: string): string {
        if (host.startsWith('http://') || host.startsWith('https://')) {
            return host;
        }

        return `https://${host}`;
    }

    /**
     * Creates instance of SDK entry point class.
     * This method establishes and authenticates connection to system API.
     * @param apiUrl - URL to system API. Usually it has the following format: `wss://ws.trade.{brand_domain}/echo/websocket`.
     * @param platformId - Identification number of your application.
     * @param authMethod - Authentication method used for connection authentication.
     * @param options
     */
    public static async create(apiUrl: string, platformId: number, authMethod: AuthMethod, options?: ClientSDKAdditionalOptions): Promise<ClientSdk> {
        const wsApiClient = new WsApiClient(apiUrl, platformId, authMethod)

        let connected = false

        while (!connected) {
            try {
                await wsApiClient.connect()
                connected = true
            } catch (err) {
                if (!(err instanceof AuthMethodRequestedReconnectException)) {
                    throw err
                }
            }
        }

        const userProfile = await UserProfile.create(wsApiClient)
        return new ClientSdk(userProfile, wsApiClient, options)
    }

    /**
     * Shuts down instance of SDK entry point class.
     */
    public async shutdown(): Promise<void> {
        await this.wsApiClient.disconnectGracefully();

        if (this.blitzOptionsFacade) {
            this.blitzOptionsFacade.close()
        }

        if (this.turboOptionsFacade) {
            this.turboOptionsFacade.close()
        }

        if (this.binaryOptionsFacade) {
            this.binaryOptionsFacade.close()
        }

        if (this.digitalOptionsFacade) {
            this.digitalOptionsFacade.close()
        }

        if (this.positionsFacade) {
            this.positionsFacade.close()
        }

        if (this.translationsFacade) {
            this.translationsFacade.close()
        }

        if (this.chatsFacade) {
            this.chatsFacade.close()
        }
    }

    /**
     * Returns balances facade class.
     */
    public async balances(): Promise<Balances> {
        if (this.balancesFacade) return this.balancesFacade;
        if (!this.balancesPromise) {
            this.balancesPromise = (async () => {
                const inst = await Balances.create(this.wsApiClient);
                this.balancesFacade = inst;
                this.balancesPromise = undefined;
                return inst;
            })();
        }
        return this.balancesPromise;
    }

    /**
     * Returns positions facade class.
     */
    public async positions(): Promise<Positions> {
        if (this.positionsFacade) return this.positionsFacade;
        if (!this.positionsPromise) {
            this.positionsPromise = (async () => {
                const actives = await this.actives();
                const state = await this.wsConnectionState();
                const inst = await Positions.create(this.wsApiClient, this.userProfile.userId, actives, state);
                this.positionsFacade = inst;
                this.positionsPromise = undefined;
                return inst;
            })();
        }
        return this.positionsPromise;
    }

    /**
     * Returns actives facade class.
     */
    public async actives(): Promise<Actives> {
        if (this.activesFacade) return this.activesFacade;
        if (!this.activesPromise) {
            this.activesPromise = (async () => {
                const translations = await this.translations();
                const inst = new Actives(this.wsApiClient, this.staticHost, translations);
                this.activesFacade = inst;
                this.activesPromise = undefined;
                return inst;
            })();
        }
        return this.activesPromise;
    }

    public async currencies(): Promise<Currencies> {
        if (this.currenciesFacade) return this.currenciesFacade;
        if (!this.currenciesPromise) {
            this.currenciesPromise = (async () => {
                const inst = new Currencies(this.wsApiClient, this.staticHost);
                this.currenciesFacade = inst;
                this.currenciesPromise = undefined;
                return inst;
            })();
        }
        return this.currenciesPromise;
    }

    /**
     * Returns quotes facade class.
     */
    public async quotes(): Promise<Quotes> {
        if (this.quotesFacade) return this.quotesFacade;
        if (!this.quotesPromise) {
            this.quotesPromise = (async () => {
                const inst = new Quotes(this.wsApiClient);
                this.quotesFacade = inst;
                this.quotesPromise = undefined;
                return inst;
            })();
        }
        return this.quotesPromise;
    }

    /**
     * Returns the shared exchange rates facade. Internal: exchange rates back the margin calculation
     * and are not part of the public API surface.
     * @internal
     * @private
     */
    private async exchangeRates(): Promise<ExchangeRates> {
        if (this.exchangeRatesFacade) return this.exchangeRatesFacade;
        if (!this.exchangeRatesPromise) {
            this.exchangeRatesPromise = (async () => {
                const inst = new ExchangeRates(this.wsApiClient);
                this.exchangeRatesFacade = inst;
                this.exchangeRatesPromise = undefined;
                return inst;
            })();
        }
        return this.exchangeRatesPromise;
    }

    /**
     * Returns blitz options facade class.
     */
    public async blitzOptions(): Promise<BlitzOptions> {
        if (this.blitzOptionsFacade) return this.blitzOptionsFacade;
        if (!this.blitzOptionsPromise) {
            this.blitzOptionsPromise = (async () => {
                if (!await this.blitzOptionsIsAvailable()) {
                    throw new Error('Blitz options are not available');
                }
                const inst = await BlitzOptions.create(this.wsApiClient);
                this.blitzOptionsFacade = inst;
                this.blitzOptionsPromise = undefined;
                return inst;
            })();
        }
        return this.blitzOptionsPromise;
    }

    /**
     * Blitz options availability check.
     */
    public async blitzOptionsIsAvailable(): Promise<boolean> {
        return this.instrumentIsAvailable('blitz-instrument')
    }

    /**
     * Returns turbo options facade class.
     */
    public async turboOptions(): Promise<TurboOptions> {
        if (this.turboOptionsFacade) return this.turboOptionsFacade;
        if (!this.turboOptionsPromise) {
            this.turboOptionsPromise = (async () => {
                if (!await this.turboOptionsIsAvailable()) {
                    throw new Error('Turbo options are not available');
                }
                const inst = await TurboOptions.create(this.wsApiClient);
                this.turboOptionsFacade = inst;
                this.turboOptionsPromise = undefined;
                return inst;
            })();
        }
        return this.turboOptionsPromise;
    }

    /**
     * Turbo options availability check.
     */
    public async turboOptionsIsAvailable(): Promise<boolean> {
        return this.instrumentIsAvailable('turbo-instrument')
    }

    /**
     * Returns binary options facade class.
     */
    public async binaryOptions(): Promise<BinaryOptions> {
        if (this.binaryOptionsFacade) return this.binaryOptionsFacade;
        if (!this.binaryOptionsPromise) {
            this.binaryOptionsPromise = (async () => {
                if (!await this.binaryOptionsIsAvailable()) {
                    throw new Error('Binary options are not available');
                }
                const inst = await BinaryOptions.create(this.wsApiClient);
                this.binaryOptionsFacade = inst;
                this.binaryOptionsPromise = undefined;
                return inst;
            })();
        }
        return this.binaryOptionsPromise;
    }

    /**
     * Binary options availability check.
     */
    public async binaryOptionsIsAvailable(): Promise<boolean> {
        return this.instrumentIsAvailable('binary-instrument')
    }

    /**
     * Returns digital options facade class.
     */
    public async digitalOptions(): Promise<DigitalOptions> {
        if (this.digitalOptionsFacade) return this.digitalOptionsFacade;
        if (!this.digitalOptionsPromise) {
            this.digitalOptionsPromise = (async () => {
                if (!await this.digitalOptionsIsAvailable()) {
                    throw new Error('Digital options are not available');
                }
                const inst = await DigitalOptions.create(this.wsApiClient);
                this.digitalOptionsFacade = inst;
                this.digitalOptionsPromise = undefined;
                return inst;
            })();
        }
        return this.digitalOptionsPromise;
    }

    /**
     * Digital options availability check.
     */
    public async digitalOptionsIsAvailable(): Promise<boolean> {
        return this.instrumentIsAvailable('digital-instrument')
    }

    /**
     * Returns margin forex facade class.
     */
    public async marginForex(): Promise<MarginForex> {
        if (this.marginForexFacade) return this.marginForexFacade;
        if (!this.marginForexPromise) {
            this.marginForexPromise = (async () => {
                if (!await this.marginForexIsAvailable()) {
                    throw new Error('Margin forex is not available');
                }
                const inst = await MarginForex.create(this.wsApiClient, await this.quotes(), await this.exchangeRates());
                this.marginForexFacade = inst;
                this.marginForexPromise = undefined;
                return inst;
            })();
        }
        return this.marginForexPromise;
    }

    /**
     * Margin forex availability check.
     */
    public async marginForexIsAvailable(): Promise<boolean> {
        return this.instrumentIsAvailable('margin-forex-instrument')
    }

    /**
     * Returns margin cfd facade class.
     */
    public async marginCfd(): Promise<MarginCfd> {
        if (this.marginCfdFacade) return this.marginCfdFacade;
        if (!this.marginCfdPromise) {
            this.marginCfdPromise = (async () => {
                if (!await this.marginCfdIsAvailable()) {
                    throw new Error('Margin CFD is not available');
                }
                const inst = await MarginCfd.create(this.wsApiClient, await this.quotes(), await this.exchangeRates());
                this.marginCfdFacade = inst;
                this.marginCfdPromise = undefined;
                return inst;
            })();
        }
        return this.marginCfdPromise;
    }

    /**
     * Margin cfd availability check.
     */
    public async marginCfdIsAvailable(): Promise<boolean> {
        return this.instrumentIsAvailable('margin-cfd-instrument')
    }

    /**
     * Returns margin crypto facade class.
     */
    public async marginCrypto(): Promise<MarginCrypto> {
        if (this.marginCryptoFacade) return this.marginCryptoFacade;
        if (!this.marginCryptoPromise) {
            this.marginCryptoPromise = (async () => {
                if (!await this.marginCryptoIsAvailable()) {
                    throw new Error('Margin crypto is not available');
                }
                const inst = await MarginCrypto.create(this.wsApiClient, await this.quotes(), await this.exchangeRates());
                this.marginCryptoFacade = inst;
                this.marginCryptoPromise = undefined;
                return inst;
            })();
        }
        return this.marginCryptoPromise;
    }

    /**
     * Margin crypto availability check.
     */
    public async marginCryptoIsAvailable(): Promise<boolean> {
        return this.instrumentIsAvailable('margin-crypto-instrument')
    }

    private async instrumentIsAvailable(instrumentFeature: string): Promise<boolean> {
        if (this.instrumentsIsAvailable.has(instrumentFeature)) {
            return this.instrumentsIsAvailable.get(instrumentFeature)!
        }

        const response = await this.wsApiClient.doRequest<FeaturesV2>(new CallGetFeaturesV2());
        for (const feature of response.features) {
            if (feature.name === instrumentFeature && feature.status === 'disabled') {
                this.instrumentsIsAvailable.set(instrumentFeature, false)
                return false
            }
        }

        this.instrumentsIsAvailable.set(instrumentFeature, true)
        return true
    }

    /**
     * Returns orders facade class.
     */
    public async orders(): Promise<Orders> {
        if (this.ordersFacade) return this.ordersFacade;
        if (!this.ordersPromise) {
            this.ordersPromise = (async () => {
                const balances = await this.balances();
                const balanceIds = balances.getBalances().map(b => b.id);
                const inst = await Orders.create(this.wsApiClient, this.userProfile.userId, balanceIds);
                this.ordersFacade = inst;
                this.ordersPromise = undefined;
                return inst;
            })();
        }
        return this.ordersPromise;
    }

    public async candles(): Promise<Candles> {
        if (this.candlesFacade) return this.candlesFacade;
        if (!this.candlesPromise) {
            this.candlesPromise = (async () => {
                const inst = new Candles(this.wsApiClient);
                this.candlesFacade = inst;
                this.candlesPromise = undefined;
                return inst;
            })();
        }
        return this.candlesPromise;
    }

    /**
     * Returns chats facade class.
     */
    public async chats(): Promise<Chats> {
        if (this.chatsFacade) return this.chatsFacade;
        if (!this.chatsPromise) {
            this.chatsPromise = (async () => {
                const inst = await Chats.create(this.wsApiClient);
                this.chatsFacade = inst;
                this.chatsPromise = undefined;
                return inst;
            })();
        }
        return this.chatsPromise;
    }

    public async realTimeChartDataLayer(activeId: number, size: number): Promise<RealTimeChartDataLayer> {
        if (!this.realTimeChartDataLayerFacade) {
            this.realTimeChartDataLayerFacade = {};
        }

        if (!this.realTimeChartDataLayerFacade[activeId]) {
            this.realTimeChartDataLayerFacade[activeId] = {};
        }

        if (!this.realTimeChartDataLayerFacade[activeId][size]) {
            this.realTimeChartDataLayerFacade[activeId][size] = (async () => {
                const candles = await this.candles();
                const wsConnectionState = await this.wsConnectionState();
                const consistencyManager = await this.candlesConsistencyManager();
                return RealTimeChartDataLayer.create(this.wsApiClient, wsConnectionState, consistencyManager, candles, activeId, size);
            })();
        }

        return this.realTimeChartDataLayerFacade[activeId][size];
    }

    /**
     * Returns ws current time.
     */
    public currentTime(): Date {
        return new Date(this.wsApiClient.currentTime.unixMilliTime)
    }

    /**
     * Subscribe to WebSocket current time updates.
     * @param callback - Callback function that will be called when current time updates.
     */
    public subscribeOnWsCurrentTime(callback: (currentTime: Date) => void): void {
        this.wsApiClient.subscribeOnWsCurrentTime((time) => callback(new Date(time)))
    }

    /**
     * Unsubscribe from WebSocket current time updates.
     * @param callback - Callback function to unsubscribe.
     */
    public unsubscribeOnWsCurrentTime(callback: (currentTime: Date) => void): void {
        this.wsApiClient.unsubscribeOnWsCurrentTime((time) => callback(new Date(time)))
    }

    /**
     * Get WebSocket connection state facade.
     */
    public async wsConnectionState(): Promise<WsConnectionState> {
        if (this.wsConnectionStateFacade) return this.wsConnectionStateFacade;
        if (!this.wsConnectionStatePromise) {
            this.wsConnectionStatePromise = (async () => {
                const inst = await WsConnectionState.create(this.wsApiClient);
                this.wsConnectionStateFacade = inst;
                this.wsConnectionStatePromise = undefined;
                return inst;
            })();
        }
        return this.wsConnectionStatePromise;
    }

    /**
     * Returns translations facade class.
     */
    public async translations(): Promise<Translations> {
        if (this.translationsFacade) return this.translationsFacade;
        if (!this.translationsPromise) {
            this.translationsPromise = (async () => {
                const inst = await Translations.create(this.host);
                this.translationsFacade = inst;
                this.translationsPromise = undefined;
                return inst;
            })();
        }
        return this.translationsPromise;
    }

    private async candlesConsistencyManager(): Promise<CandlesConsistencyManager> {
        if (this.candlesConsistencyManagerFacade) return this.candlesConsistencyManagerFacade;
        if (!this.candlesConsistencyManagerPromise) {
            this.candlesConsistencyManagerPromise = (async () => {
                const candles = await this.candles();
                const wsConnectionState = await this.wsConnectionState();
                const inst = new CandlesConsistencyManager(wsConnectionState, candles);
                this.candlesConsistencyManagerFacade = inst;
                this.candlesConsistencyManagerPromise = undefined;
                return inst;
            })();
        }
        return this.candlesConsistencyManagerPromise;
    }
}

export interface ClientSDKAdditionalOptions {
    staticHost?: string;
    host?: string;
}

/**
 * Authenticates user in system APIs.
 */
export interface AuthMethod {
    /**
     * Should implement authentication logic in WebSocket API.
     * @param wsApiClient - Instance of WebSocket API client.
     */
    authenticateWsApiClient(wsApiClient: WsApiClient): Promise<boolean>
}

/**
 * Storage interface for OAuth tokens.
 */
export interface OAuthTokensStorage {
    /**
     * Gets stored OAuth tokens.
     */
    get(): Promise<{ accessToken: string; refreshToken?: string }>;

    /**
     * Stores OAuth tokens.
     * @param tokens
     */
    set(tokens: { accessToken: string; refreshToken?: string }): Promise<void>;
}

/**
 * Dummy implementation of OAuth tokens storage.
 */
class DummyOAuthTokensStorage implements OAuthTokensStorage {
    private tokens: { accessToken: string; refreshToken?: string } = {accessToken: ''};

    get(): Promise<{ accessToken: string; refreshToken?: string }> {
        return Promise.resolve(this.tokens);
    }

    set(tokens: { accessToken: string; refreshToken?: string }): Promise<void> {
        this.tokens = tokens;
        return Promise.resolve();
    }
}

/**
 * Implements SSID authentication flow.
 */
export class SsidAuthMethod implements AuthMethod {
    /**
     * Accepts SSID for authentication.
     *
     * @param ssid - User's session ID.
     */
    public constructor(private readonly ssid: string) {
    }

    /**
     * Authenticates client in WebSocket API.
     * @param wsApiClient - Instance of WebSocket API client.
     */
    public async authenticateWsApiClient(wsApiClient: WsApiClient): Promise<boolean> {
        const authResponse = await wsApiClient.doRequest<Authenticated>(new Authenticate(this.ssid))
        return authResponse.isSuccessful
    }
}

type AuthResult =
    | { ok: true; refreshed: false }
    | { ok: true; refreshed: true }
    | { ok: false };

/**
 * Options for {@link OAuthMethod}.
 */
export interface OAuthMethodOptions {
    /**
     * Base URL for API requests.
     */
    apiBaseUrl: string;

    /**
     * Client ID.
     */
    clientId: number;

    /**
     * Redirect URI.
     */
    redirectUri: string;

    /**
     * Scope.
     */
    scope: string;

    /**
     * Client secret (only for server-side applications).
     */
    clientSecret?: string;

    /**
     * Access token.
     */
    accessToken?: string;

    /**
     * Refresh token (only for server-side applications).
     * @deprecated Use tokensStorage instead.
     */
    refreshToken?: string;

    /**
     * Affiliate ID.
     */
    affId?: number;

    /**
     * Affiliate tracking info.
     */
    afftrack?: string;

    /**
     * Affiliate model.
     */
    affModel?: string;

    /**
     * Storage for OAuth tokens. Recommended: with a storage (and, on the server side,
     * a refresh token) the SDK refreshes the access token by itself when re-authentication
     * fails during automatic reconnection.
     */
    tokensStorage?: OAuthTokensStorage;
}

/**
 * Implements OAuth2 authentication flow.
 */
export class OAuthMethod implements AuthMethod {
    private isBrowser = typeof window !== 'undefined';
    private attempts = 0;

    private readonly apiBaseUrl: string;
    private readonly clientId: number;
    private readonly redirectUri: string;
    private readonly scope: string;
    private readonly clientSecret?: string;
    private accessToken?: string;
    private refreshToken?: string;
    private readonly affId?: number;
    private readonly afftrack?: string;
    private readonly affModel?: string;
    private readonly tokensStorage?: OAuthTokensStorage;

    /**
     * Accepts options for OAuth2 authentication.
     * @param options - See {@link OAuthMethodOptions}.
     */
    public constructor(options: OAuthMethodOptions);
    /**
     * Accepts parameters for OAuth2 authentication.
     * @param apiBaseUrl - Base URL for API requests.
     * @param clientId - Client ID.
     * @param redirectUri - Redirect URI.
     * @param scope - Scope.
     * @param clientSecret - Client secret (optional, only for server-side applications).
     * @param accessToken - Access token (optional).
     * @param refreshToken - Refresh token (optional, only for server-side applications). @deprecated Use tokensStorage instead.
     * @param affId - Affiliate ID (optional).
     * @param afftrack - Affiliate tracking info (optional).
     * @param affModel - Affiliate model (optional).
     * @param tokensStorage - Storage for OAuth tokens (optional).
     * @deprecated Use the {@link OAuthMethodOptions} object form instead: `new OAuthMethod({apiBaseUrl, clientId, ...})`.
     */
    public constructor(
        apiBaseUrl: string,
        clientId: number,
        redirectUri: string,
        scope: string,
        clientSecret?: string,
        accessToken?: string,
        refreshToken?: string,
        affId?: number,
        afftrack?: string,
        affModel?: string,
        tokensStorage?: OAuthTokensStorage,
    );
    public constructor(
        apiBaseUrlOrOptions: string | OAuthMethodOptions,
        clientId?: number,
        redirectUri?: string,
        scope?: string,
        clientSecret?: string,
        accessToken?: string,
        refreshToken?: string,
        affId?: number,
        afftrack?: string,
        affModel?: string,
        tokensStorage?: OAuthTokensStorage,
    ) {
        const options: OAuthMethodOptions = typeof apiBaseUrlOrOptions === 'string'
            ? {
                apiBaseUrl: apiBaseUrlOrOptions,
                clientId: clientId!,
                redirectUri: redirectUri!,
                scope: scope!,
                clientSecret,
                accessToken,
                refreshToken,
                affId,
                afftrack,
                affModel,
                tokensStorage,
            }
            : apiBaseUrlOrOptions;

        this.apiBaseUrl = options.apiBaseUrl;
        this.clientId = options.clientId;
        this.redirectUri = options.redirectUri;
        this.scope = options.scope;
        this.clientSecret = options.clientSecret;
        this.accessToken = options.accessToken;
        this.refreshToken = options.refreshToken;
        this.affId = options.affId;
        this.afftrack = options.afftrack;
        this.affModel = options.affModel;
        this.tokensStorage = options.tokensStorage;

        if (!this.tokensStorage) {
            this.tokensStorage = new DummyOAuthTokensStorage();

            this.tokensStorage.set({
                accessToken: this.accessToken || '',
                refreshToken: this.refreshToken,
            }).then();
        }

        if (this.isBrowser && this.clientSecret) {
            throw new Error('Client secret should not be used in browser applications');
        }
    }

    /**
     * Authenticates client in WebSocket API.
     * @param wsApiClient
     */
    public async authenticateWsApiClient(wsApiClient: WsApiClient): Promise<boolean> {
        const maxAttempts = 4;
        this.attempts += 1;

        const result = await this.authenticateWsApiClientWithoutAttempts(wsApiClient);

        if (result.ok) {
            if (result.refreshed) {
                throw new AuthMethodRequestedReconnectException();
            }

            this.attempts = 0;
            return true;
        }

        if (this.attempts >= maxAttempts - 1) {
            return false;
        }

        const backoffMs = Math.min(500 * 2 ** this.attempts, 5000);
        await this.sleep(backoffMs);
        throw new AuthMethodRequestedReconnectException();
    }


    private async authenticateWsApiClientWithoutAttempts(wsApiClient: WsApiClient): Promise<AuthResult> {
        const tokens = await this.tokensStorage!.get();

        if (!tokens.accessToken) {
            return {ok: false};
        }

        const authResponse = await wsApiClient.doRequest<Authenticated>(
            new Authenticate(tokens.accessToken)
        );

        if (authResponse.isSuccessful) {
            return {ok: true, refreshed: false};
        }

        if (!tokens.refreshToken || !this.clientSecret) {
            return {ok: false};
        }

        try {
            await this.refreshAccessToken();

            return {ok: true, refreshed: true};
        } catch {
            return {ok: false};
        }
    }

    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Creates authorization URL and code verifier for PKCE flow.
     */
    public async createAuthorizationUrl(): Promise<{ url: string; codeVerifier: string }> {
        const codeVerifier = this.generateCodeVerifier(96);
        const codeChallenge = await this.generateCodeChallenge(codeVerifier);

        const state = this.randomUrlSafe(16);

        const request = new HttpOAuthRequest(
            this.redirectUri,
            this.clientId,
            this.scope,
            codeChallenge,
            "S256",
            state,
            this.affId,
            this.afftrack,
            this.affModel
        )

        let url = this.apiBaseUrl
        if (!this.apiBaseUrl.startsWith('http://') && !this.apiBaseUrl.startsWith('https://')) {
            url = `https://${this.apiBaseUrl}`
        }

        return {url: request.buildUrl(url), codeVerifier};
    }

    /**
     * Exchanges authorization code for access token and refresh token.
     * @param code
     * @param codeVerifier
     */
    public async issueAccessTokenWithAuthCode(code: string, codeVerifier: string): Promise<{
        accessToken: string,
        expiresIn: number,
        refreshToken?: string
    }> {
        const httpApiClient = this.httpApiClient()
        const response = await httpApiClient.doRequest(
            new HttpAccessTokenRequest(code, this.clientId, codeVerifier, this.redirectUri)
        )

        if (response.status === 200 && response.data.accessToken) {
            await this.tokensStorage!.set({
                accessToken: response.data.accessToken,
                refreshToken: response.data.refreshToken
            })

            return {
                accessToken: response.data.accessToken,
                expiresIn: response.data.expiresIn,
                refreshToken: response.data.refreshToken
            }
        } else {
            throw new Error(`Failed to issue access token: ${response.status}`)
        }
    }

    private generateCodeVerifier(length = 64): string {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
        let result = '';
        const array = new Uint8Array(length);
        crypto.getRandomValues(array);
        for (let i = 0; i < length; i++) {
            result += chars[array[i] % chars.length];
        }
        return result;
    }

    private async generateCodeChallenge(codeVerifier: string): Promise<string> {
        const data = new TextEncoder().encode(codeVerifier);
        const digest = await crypto.subtle.digest('SHA-256', data);
        return this.base64url(new Uint8Array(digest));
    }

    private randomUrlSafe(bytes = 16): string {
        const a = new Uint8Array(bytes);
        crypto.getRandomValues(a);
        return this.base64url(a);
    }

    private base64url(input: Uint8Array): string {
        let str = '';
        for (let i = 0; i < input.length; i++) str += String.fromCharCode(input[i]);
        return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    }

    public async refreshAccessToken(): Promise<{
        accessToken: string,
        expiresIn: number,
        refreshToken?: string
    }> {
        const tokens = await this.tokensStorage!.get();

        if (!tokens.refreshToken || !this.clientSecret) {
            return Promise.reject('Refresh token or client secret is not set');
        }

        const httpApiClient = this.httpApiClient()
        const response = await httpApiClient.doRequest(
            new HttpRefreshAccessTokenRequest(tokens.refreshToken, this.clientId, this.clientSecret)
        )

        if (response.status === 200 && 'accessToken' in response.data) {
            await this.tokensStorage!.set({
                accessToken: response.data.accessToken,
                refreshToken: response.data.refreshToken
            })

            return {
                accessToken: response.data.accessToken,
                expiresIn: response.data.expiresIn,
                refreshToken: response.data.refreshToken
            }
        }

        if ('code' in response.data) {
            return Promise.reject(`Failed to refresh access token: ${response.data.code} ${response.data.message}`);
        }

        return Promise.reject(`Failed to refresh access token: ${response.status}`);
    }

    private httpApiClient() {
        if (!this.apiBaseUrl.startsWith('http://') && !this.apiBaseUrl.startsWith('https://')) {
            return new HttpApiClient(`https://${this.apiBaseUrl}`);
        }

        return new HttpApiClient(this.apiBaseUrl);
    }
}

/**
 * @deprecated Use {@link OAuthMethod} instead.
 * Implements login/password authentication flow.
 */
export class LoginPasswordAuthMethod implements AuthMethod {
    private readonly httpApiClient: HttpApiClient

    /**
     * Accepts login and password for authentication.
     *
     * @param httpApiUrl Base URL for HTTP API.
     * @param login User login.
     * @param password User password.
     */
    public constructor(
        private readonly httpApiUrl: string,
        private readonly login: string,
        private readonly password: string
    ) {
        this.httpApiClient = new HttpApiClient(this.httpApiUrl)
    }

    /**
     * Authenticates client in WebSocket API.
     * @param wsApiClient WebSocket API client instance.
     */
    public async authenticateWsApiClient(wsApiClient: WsApiClient): Promise<boolean> {
        const response = await this.httpApiClient.doRequest(
            new HttpLoginRequest(this.login, this.password)
        )

        if (response.status === 200 && response.data.code === 'success') {
            const authResponse = await wsApiClient.doRequest<Authenticated>(
                new Authenticate(response.data.ssid)
            )
            return authResponse.isSuccessful
        }

        return false
    }
}

export class AuthMethodRequestedReconnectException extends Error {
    constructor(message = "Auth method requested reconnect", options?: { cause?: unknown }) {
        super(message);
        this.name = "AuthMethodRequestedReconnectException";

        if (options?.cause) {
            this.cause = options.cause;
        }

        Object.setPrototypeOf(this, new.target.prototype);
    }
}

/**
 * Thrown when the server rejects authentication.
 *
 * If re-authentication keeps failing during automatic reconnection, the client stops
 * reconnecting, switches to the terminal {@link WsConnectionStateEnum.AuthenticationFailed}
 * state and rejects all new requests with this error. Create a new {@link ClientSdk}
 * instance with fresh credentials to recover.
 */
export class AuthenticationFailedError extends Error {
    constructor(message = "authentication is failed") {
        super(message);
        this.name = "AuthenticationFailedError";

        Object.setPrototypeOf(this, new.target.prototype);
    }
}

/**
 * Don't use this class directly from your code. Use {@link ClientSdk.userProfile} field instead.
 *
 * User profile facade class. Stores information about the user on whose behalf your application is working.
 */
export class UserProfile {
    public readonly userId: number
    public readonly firstName: string
    public readonly lastName: string
    public readonly email: string

    /**
     * Creates instance of class {@link UserProfile}.
     * @internal
     * @private
     * @param profile
     */
    private constructor(profile: CoreProfileV1) {
        this.userId = profile.userId
        this.firstName = profile.firstName
        this.lastName = profile.lastName
        this.email = profile.email
    }

    /**
     * Requests information about current user, puts the information to instance of class UserProfile and returns it.
     * @param wsApiClient - Instance of WebSocket API client.
     */
    public static async create(wsApiClient: WsApiClient): Promise<UserProfile> {
        const userProfile = await wsApiClient.doRequest<CoreProfileV1>(new CallCoreGetProfileV1())
        return new UserProfile(userProfile)
    }
}

/**
 * Don't use this class directly from your code. Use {@link ClientSdk.balances} static method instead.
 *
 * Balances facade class. Stores information about user's balances. Keeps balances' information up to date.
 */
export class Balances {
    /**
     * Balances current state.
     * @private
     */
    private balances: Map<number, Balance> = new Map<number, Balance>()

    /**
     * Create instance from DTO.
     * @param types - List of supported balance type ids.
     * @param balancesMsg - Balances data transfer object.
     * @param wsApiClient - Instance of WebSocket API client.
     * @internal
     * @private
     */
    private constructor(private readonly types: number[], balancesMsg: BalancesAvailableBalancesV1, wsApiClient: WsApiClient) {
        for (const index in balancesMsg.items) {
            const balance = new Balance(balancesMsg.items[index], wsApiClient)
            this.balances.set(balance.id, balance)
        }
    }

    /**
     * Requests information about user's balances, subscribes on user's balances updates, puts the information to instance of class Balances and returns it.
     * @param wsApiClient - Instance of WebSocket API client.
     */
    public static async create(wsApiClient: WsApiClient): Promise<Balances> {
        const types = [1, 4]
        const balancesMsg = await wsApiClient.doRequest<BalancesAvailableBalancesV1>(new CallBalancesGetAvailableBalancesV1(types))
        const balances = new Balances(types, balancesMsg, wsApiClient)
        let hasMargin = false

        for (const [index] of balances.balances) {
            const balance = balances.balances.get(index)!
            await wsApiClient.doRequest<Result>(new CallSubscribeMarginPortfolioBalanceChangedV1(balance.id))

            if (balance.isMargin) {
                const marginBalance = await wsApiClient.doRequest<MarginPortfolioBalanceV1>(new CallMarginGetMarginBalanceV1(balance.id))
                balance.updateMargin(marginBalance)
                hasMargin = true
            }
        }

        if (hasMargin) {
            await wsApiClient.subscribe<MarginPortfolioBalanceV1>(new SubscribeMarginPortfolioBalanceChangedV1(), (event: MarginPortfolioBalanceV1) => {
                balances.updateMarginBalance(event)
            })
        }

        await wsApiClient.subscribe<BalancesBalanceChangedV1>(new SubscribeBalancesBalanceChangedV1(), (event: BalancesBalanceChangedV1) => {
            balances.updateBalance(event)
        })

        return balances
    }

    /**
     * Returns list of user's balances. Every item of the list is reference to refreshable object.
     */
    public getBalances(): Balance[] {
        const list: Balance[] = []
        for (const [index] of this.balances) {
            list.push(this.balances.get(index)!)
        }
        return list
    }

    /**
     * Returns user's balance with specified ID. If balance does not exist then error will be thrown.
     * @param balanceId - Balance identification number.
     */
    public getBalanceById(balanceId: number): Balance {
        if (!this.balances.has(balanceId)) {
            throw new Error(`balance with id '${balanceId}' is not found`)
        }

        return this.balances.get(balanceId)!
    }

    /**
     * Adds specified callback to balance update subscribers' list.
     *
     * @param balanceId
     * @param callback
     */
    public subscribeOnUpdateBalance(balanceId: number, callback: CallbackForBalanceUpdate): void {
        if (!this.balances.has(balanceId)) {
            throw new Error(`balance with id '${balanceId}' is not found`)
        }

        this.balances.get(balanceId)!.subscribeOnUpdate(callback)
    }

    /**
     * Removes specified callback from balance update subscribers' list.
     *
     * @param balanceId
     * @param callback
     */
    public unsubscribeOnUpdateBalance(balanceId: number, callback: CallbackForBalanceUpdate): void {
        if (!this.balances.has(balanceId)) {
            throw new Error(`balance with id '${balanceId}' is not found`)
        }

        this.balances.get(balanceId)!.unsubscribeOnUpdate(callback)
    }

    /**
     * Updates instance from DTO.
     * @param balanceChangedMsg - Balances data transfer object.
     * @private
     */
    private updateBalance(balanceChangedMsg: BalancesBalanceChangedV1): void {
        if (!this.types.includes(balanceChangedMsg.type)) {
            return
        }

        if (!this.balances.has(balanceChangedMsg.id)) {
            return
        }

        this.balances.get(balanceChangedMsg.id)!.update(balanceChangedMsg)
    }

    /**
     * Updates instance from DTO.
     * @param balanceChangedMsg - Margin balances data transfer object.
     * @private
     */
    private updateMarginBalance(balanceChangedMsg: MarginPortfolioBalanceV1): void {
        if (!this.types.includes(balanceChangedMsg.type)) {
            return
        }

        if (!this.balances.has(balanceChangedMsg.id)) {
            return
        }

        this.balances.get(balanceChangedMsg.id)!.updateMargin(balanceChangedMsg)
    }
}

/**
 * User's balance refreshable class.
 */
export class Balance {
    /**
     * User's balance identification number.
     */
    public id: number

    /**
     * User's balance type.
     */
    public type: BalanceType | undefined

    /**
     * Current amount of money on user's balance.
     */
    public amount: number

    /**
     * Current amount of bonuses.
     */
    public bonusAmount: number

    /**
     * User's balance currency code (ISO 4217).
     */
    public currency: string

    /**
     * User's identification number.
     */
    public userId: number

    /**
     * Is margin balance.
     */
    public isMargin: boolean = false

    /**
     * Gross Profit and Loss (PnL).
     */
    public pnl: number | undefined

    /**
     * Net Profit and Loss (PnL) after deductions.
     */
    public pnlNet: number | undefined

    /**
     * Total equity in the account.
     */
    public equity: number | undefined

    /**
     * Total equity in USD.
     */
    public equityUsd: number | undefined

    /**
     * Swap charges for holding positions overnight.
     */
    public swap: number | undefined

    /**
     * Dividends received or paid.
     */
    public dividends: number | undefined

    /**
     * Margin used by the account.
     */
    public margin: number | undefined

    /**
     * Available margin for new positions.
     */
    public available: number | undefined

    /**
     * Current amount of money on margin user's balance.
     */
    public cash: number | undefined

    /**
     * Margin level as a percentage.
     */
    public marginLevel: number | undefined

    /**
     * Stop out level where positions are closed to prevent losses.
     */
    public stopOutLevel: number | undefined

    /**
     * Balance updates observer.
     * @private
     */
    private onUpdateObserver: Observable<Balance> = new Observable<Balance>()

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private wsApiClient: WsApiClient

    /**
     * Initialises the class instance from DTO.
     * @param msg - Balance data transfer object.
     * @param wsApiClient
     * @internal
     * @private
     */
    public constructor(msg: BalancesAvailableBalancesV1Balance, wsApiClient: WsApiClient) {
        this.id = msg.id
        this.type = this.convertBalanceType(msg.type)
        this.amount = msg.amount
        this.bonusAmount = msg.bonusAmount
        this.currency = msg.currency
        this.userId = msg.userId
        this.isMargin = msg.isMargin
        this.wsApiClient = wsApiClient
    }

    /**
     * Adds specified callback to balance update subscribers' list.
     * @param callback - Callback will be called for every change of balance.
     */
    public subscribeOnUpdate(callback: CallbackForBalanceUpdate): void {
        this.onUpdateObserver.subscribe(callback)
    }

    /**
     * Removes specified callback from balance update subscribers' list.
     * @param callback - Callback for remove.
     */
    public unsubscribeOnUpdate(callback: CallbackForBalanceUpdate): void {
        this.onUpdateObserver.unsubscribe(callback)
    }

    /**
     * Resets demo balance to 10000.
     */
    public async resetDemoBalance(): Promise<void> {
        if (this.type !== BalanceType.Demo) {
            throw new Error('Only demo balance can be reset')
        }

        await this.wsApiClient.doRequest(new CallInternalBillingResetTrainingBalanceV4(this.id, 10000))
    }

    /**
     * Returns available amount for margin trading.
     */
    public availableForMarginAmount(): number {
        if (this.isMargin) {
            return this.available || 0
        }

        return this.amount
    }

    /**
     * Returns available amount for options trading.
     */
    public availableForOptionsAmount(): number {
        if (this.isMargin) {
            if (this.available && this.cash) {
                if (this.available < this.cash) {
                    return this.available + this.bonusAmount
                } else {
                    return this.cash + this.bonusAmount
                }
            }
        }

        return this.amount + this.bonusAmount
    }

    /**
     * Updates the class instance from DTO.
     * @param msg - Balance data transfer object.
     * @private
     */
    update(msg: BalancesBalanceChangedV1): void {
        this.type = this.convertBalanceType(msg.type)
        this.amount = msg.amount
        this.bonusAmount = msg.bonusAmount
        this.currency = msg.currency
        this.userId = msg.userId

        this.onUpdateObserver.notify(this)
    }

    updateMargin(msg: MarginPortfolioBalanceV1): void {
        this.pnl = msg.pnl
        this.pnlNet = msg.pnlNet
        this.equity = msg.equity
        this.equityUsd = msg.equityUsd
        this.swap = msg.swap
        this.dividends = msg.dividends
        this.margin = msg.margin
        this.available = msg.available
        this.cash = msg.cash
        this.marginLevel = msg.marginLevel
        this.stopOutLevel = msg.stopOutLevel
        this.bonusAmount = msg.bonus

        this.onUpdateObserver.notify(this)
    }

    /**
     * Converts balance type id to text representation.
     * @param typeId - Balance type ID.
     * @private
     */
    private convertBalanceType(typeId: number): BalanceType | undefined {
        switch (typeId) {
            case 1:
                return BalanceType.Real
            case 4:
                return BalanceType.Demo
        }

        return undefined
    }
}

/**
 * WebSocket connection state enum.
 */
export enum WsConnectionStateEnum {
    /**
     * WebSocket is connected and ready to use
     */
    Connected = 'connected',

    /**
     * WebSocket is disconnected
     */
    Disconnected = 'disconnected',

    /**
     * Terminal state: the client failed to re-authenticate during automatic reconnection
     * (e.g. the session/SSID has expired or was invalidated). The client will not reconnect
     * automatically and all new requests are rejected. Create a new {@link ClientSdk}
     * instance with fresh credentials to recover.
     */
    AuthenticationFailed = 'authenticationFailed',
}

/**
 * Do not use this class directly from your code. Use {@link ClientSdk.wsConnectionState} static method instead.
 *
 * WebSocket connection state facade.
 */
export class WsConnectionState {
    private readonly wsApiClient: WsApiClient
    private onStateChangedObserver: Observable<WsConnectionStateEnum> = new Observable<WsConnectionStateEnum>()

    private constructor(wsApiClient: WsApiClient) {
        this.wsApiClient = wsApiClient
        this.wsApiClient.onConnectionStateChanged = (state: WsConnectionStateEnum) => {
            this.onStateChangedObserver.notify(state)
        }
    }

    public static async create(wsApiClient: WsApiClient): Promise<WsConnectionState> {
        return new WsConnectionState(wsApiClient)
    }

    /**
     * Subscribe to WebSocket connection state changes.
     * @param callback - Callback function that will be called when the state changes.
     */
    public subscribeOnStateChanged(callback: (state: WsConnectionStateEnum) => void): void {
        this.onStateChangedObserver.subscribe(callback)
    }

    /**
     * Unsubscribe from WebSocket connection state changes.
     * @param callback - Callback function to unsubscribe.
     */
    public unsubscribeOnStateChanged(callback: (state: WsConnectionStateEnum) => void): void {
        this.onStateChangedObserver.unsubscribe(callback)
    }
}

/**
 * Don't use this class directly from your code. Use {@link ClientSdk.candles} static method instead.
 *
 * Candles facade class.
 */
export class Candles {
    /**
     * Instance of WebSocket API client.
     * @private
     */
    private wsApiClient: WsApiClient

    /**
     * Creates class instance.
     * @param wsApiClient - Instance of WebSocket API client.
     * @internal
     * @private
     */
    public constructor(wsApiClient: WsApiClient) {
        this.wsApiClient = wsApiClient
    }


    /**
     * Get candles for specified active.
     * @param activeId
     * @param size
     * @param options
     */
    public async getCandles(activeId: number,
                            size: number,
                            options: {
                                from?: number,
                                to?: number,
                                fromId?: number,
                                toId?: number,
                                count?: number,
                                backoff?: number
                                onlyClosed?: boolean
                                kind?: string,
                                splitNormalization?: boolean,
                            } | undefined = undefined
    ): Promise<Candle[]> {
        const response = await this.wsApiClient.doRequest<QuotesHistoryCandlesV2>(new CallQuotesHistoryGetCandlesV2({
            activeId,
            size,
            options
        }));

        return response.candles
    }
}

/**
 * Candle data transfer object.
 */
export class Candle {
    id: number
    from: number
    to: number
    open: number
    close: number
    min: number
    max: number
    volume: number
    at: number | undefined

    constructor(data: {
        id: number,
        from: number,
        to: number,
        open: number,
        close: number,
        min: number,
        max: number,
        volume: number,
        at: number | undefined
    }) {
        this.id = data.id
        this.from = data.from
        this.to = data.to
        this.open = data.open
        this.close = data.close
        this.min = data.min
        this.max = data.max
        this.volume = data.volume
        this.at = data.at
    }
}

/**
 * Available translation groups.
 */
export enum TranslationGroup {
    Front = 'front',
    Assets = 'assets',
    Desktop = 'desktop'
}

/**
 * Don't use this class directly from your code. Use {@link ClientSdk.translations} static method instead.
 *
 * Translations facade class.
 */
export class Translations {
    private translations: Record<string, Record<string, string>> = {}
    private reloadInterval: NodeJS.Timeout | undefined
    private readonly reloadIntervalMs: number = 10 * 60 * 1000 // 10 minutes
    private readonly httpApiClient: HttpApiClient
    private loadedLanguages: Set<string> = new Set()
    private loadedGroups: Set<TranslationGroup> = new Set()

    private inFlight: Map<string, Promise<void>> = new Map()

    private readonly retryAttempts = 3
    private readonly retryBaseDelayMs = 300
    private readonly retryMaxDelayMs = 2000

    private constructor(host: string) {
        this.httpApiClient = new HttpApiClient(host)
    }

    public static async create(host: string): Promise<Translations> {
        const instance = new Translations(host)
        await instance.fetchTranslations('en', [TranslationGroup.Front])
        instance.startAutoReload()
        return instance
    }

    private startAutoReload(): void {
        this.reloadInterval = setInterval(async () => {
            for (const lang of this.loadedLanguages) {
                const groups = Array.from(this.loadedGroups)
                if (groups.length > 0) {
                    await this.fetchTranslations(lang, groups)
                }
            }
        }, this.reloadIntervalMs)
    }

    /**
     * Fetches translations from the server.
     * @param lang - Language code (e.g. 'en', 'ru')
     * @param groups - Array of translation groups to fetch
     */
    public async fetchTranslations(lang: string, groups: TranslationGroup[]): Promise<void> {
        const key = this.makeFetchKey(lang, groups)

        const existing = this.inFlight.get(key)
        if (existing) return existing

        const promise = this.fetchTranslationsWithRetry(lang, groups).catch((err) => {
            console.warn(`[Translations] Failed to fetch translations: lang=${lang} groups=${groups.join(',')}`, err)
        }).finally(() => {
            this.inFlight.delete(key)
        })

        this.inFlight.set(key, promise)
        return promise
    }

    private async fetchTranslationsWithRetry(lang: string, groups: TranslationGroup[]): Promise<void> {
        for (let attempt = 1; attempt <= this.retryAttempts; attempt++) {
            const res = await this.tryFetchTranslationsOnce(lang, groups, attempt)

            if (res.ok) {
                return
            }

            if (attempt === this.retryAttempts) {
                console.warn(
                    `[Translations] Could not fetch translations after ${this.retryAttempts} attempts: lang=${lang} groups=${groups.join(',')}`,
                    res.error
                )
                return
            }

            await this.sleep(this.calcRetryDelay(attempt))
        }
    }

    private async tryFetchTranslationsOnce(
        lang: string,
        groups: TranslationGroup[],
        attempt: number
    ): Promise<{ ok: true } | { ok: false; error: unknown }> {
        try {
            const response = await this.httpApiClient.doRequest<HttpGetTranslationsResponse>(
                new HttpGetTranslationsRequest(lang, groups),
            )

            if (!response.isSuccessful || !response.data) {
                return {ok: false, error: new Error(`Unsuccessful response (attempt ${attempt})`)}
            }

            const next = response.data.result?.[lang]
            if (!next || Object.keys(next).length === 0) {
                return {
                    ok: false,
                    error: new Error(`Empty translations payload for lang=${lang} (attempt ${attempt})`)
                }
            }

            this.translations[lang] = {...(this.translations[lang] ?? {}), ...next}

            this.loadedLanguages.add(lang)
            groups.forEach(group => this.loadedGroups.add(group))

            return {ok: true}
        } catch (err) {
            return {ok: false, error: err}
        }
    }

    private makeFetchKey(lang: string, groups: TranslationGroup[]): string {
        const sorted = [...groups].sort().join(',')
        return `${lang}:${sorted}`
    }

    private calcRetryDelay(attempt: number): number {
        const exp = Math.min(this.retryMaxDelayMs, this.retryBaseDelayMs * Math.pow(2, attempt - 1))
        const jitter = Math.floor(Math.random() * 100)
        return exp + jitter
    }

    private sleep(ms: number): Promise<void> {
        return new Promise((resolve) => setTimeout(resolve, ms))
    }

    /**
     * Gets translation for a specific key in the specified language.
     * @param key - Translation key (e.g. 'front.W')
     * @param lang - Language code (defaults to 'en')
     */
    public getTranslation(key: string, lang: string = 'en'): string {
        return this.translations[lang]?.[key] || key
    }

    /**
     * Stops automatic reloading of translations and cleans up resources.
     */
    public close(): void {
        if (this.reloadInterval) {
            clearInterval(this.reloadInterval)
            this.reloadInterval = undefined
        }

        this.inFlight.clear()
    }
}

/**
 * Callback for handle balance's update.
 */
export type CallbackForBalanceUpdate = (balance: Balance) => void

/**
 * Balance type enum.
 */
export enum BalanceType {
    /**
     * Real balance type. This type is used for trading on real funds.
     */
    Real = 'real',

    /**
     * Demo balance type. This type is used for practice/testing on non-real funds. Funds on demo balance can't be withdrawal.
     */
    Demo = 'demo',
}


/**
 * Don't use this class directly from your code. Use {@link ClientSdk.actives} static method instead.
 *
 * Actives facade class. Stores information about actives. Keeps actives' information up to date.
 */
export class Actives {
    private wsApiClient: WsApiClient;
    private translations: Translations;
    private activeCache = new Map<number, Promise<Active>>();
    private activeData = new Map<number, Active>();
    private staticHost: string;

    public constructor(wsApiClient: WsApiClient, staticHost: string, translations: Translations) {
        this.wsApiClient = wsApiClient;
        this.staticHost = staticHost;
        this.translations = translations;
    }

    /**
     * Returns active data with caching.
     * @param activeId - Active ID.
     */
    public async getActive(activeId: number): Promise<Active> {
        if (this.activeData.has(activeId)) {
            return this.activeData.get(activeId)!;
        }

        if (this.activeCache.has(activeId)) {
            return this.activeCache.get(activeId)!;
        }

        const activePromise = this.wsApiClient.doRequest<ActiveV5>(new CallGetActiveV5(activeId))
            .then((response) => {
                const active = new Active(response, this.staticHost, this.translations)
                this.activeData.set(activeId, active);
                this.activeCache.delete(activeId);
                return active;
            })
            .catch((error) => {
                this.activeCache.delete(activeId);
                throw error;
            });

        this.activeCache.set(activeId, activePromise);
        return activePromise;
    }
}

/**
 * Active data transfer object.
 */
export class Active {
    /**
     * Active ID.
     */
    id: number

    /**
     * Active name.
     */
    name: string

    /**
     * Active description.
     */
    description: string

    /**
     * Active localization key.
     */
    localizationKey: string

    /**
     * Active image URL.
     */
    imageUrl: string

    /**
     * Is active OTC.
     */
    isOtc: boolean

    /**
     * Trading time from.
     */
    timeFrom: string

    /**
     * Trading time to.
     */
    timeTo: string

    /**
     * Active precision.
     */
    precision: number

    /**
     * Active pip scale.
     */
    pipScale: number

    /**
     * Active spread plus.
     */
    spreadPlus: number

    /**
     * Active spread minus.
     */
    spreadMinus: number

    /**
     * Active expiration days.
     */
    expirationDays: number[]

    /**
     * Active currency left side.
     */
    currencyLeftSide: string

    /**
     * Active currency right side.
     */
    currencyRightSide: string

    /**
     * Active type.
     */
    type: string

    /**
     * Active min quantity.
     */
    minQty: number

    /**
     * Active quantity step.
     */
    qtyStep: number

    /**
     * Active quantity type.
     */
    typeQty: string

    constructor(response: ActiveV5, staticHost: string, translations: Translations) {
        this.id = response.id
        this.localizationKey = `${TranslationGroup.Front}.${response.name}`
        this.name = translations.getTranslation(this.localizationKey)
        this.description = translations.getTranslation(`${TranslationGroup.Front}.${response.description}`)
        this.imageUrl = `${staticHost}${response.image}`
        this.isOtc = response.isOtc
        this.timeFrom = response.timeFrom
        this.timeTo = response.timeTo
        this.precision = response.precision
        this.pipScale = response.pipScale
        this.spreadPlus = response.spreadPlus
        this.spreadMinus = response.spreadMinus
        this.expirationDays = response.expirationDays
        this.currencyLeftSide = response.currencyLeftSide
        this.currencyRightSide = response.currencyRightSide
        this.type = response.type
        this.minQty = response.minQty
        this.qtyStep = response.qtyStep
        this.typeQty = response.typeQty
    }
}

/**
 * Don't use this class directly from your code. Use {@link ClientSdk.currencies} static method instead.
 *
 * Currencies facade class. Stores information about currencies. Keeps currencies information up to date.
 */
export class Currencies {
    private wsApiClient: WsApiClient;
    private currencyCache = new Map<string, Promise<Currency>>();
    private currencyData = new Map<string, Currency>();
    private staticHost: string;

    public constructor(wsApiClient: WsApiClient, staticHost: string) {
        this.wsApiClient = wsApiClient;
        this.staticHost = staticHost;
    }

    /**
     * Returns currency data with caching.
     * @param currencyCode - Currency code (example: USD).
     */
    public async getCurrency(currencyCode: string): Promise<Currency> {
        if (this.currencyData.has(currencyCode)) {
            return this.currencyData.get(currencyCode)!;
        }

        if (this.currencyCache.has(currencyCode)) {
            return this.currencyCache.get(currencyCode)!;
        }

        const currencyPromise = this.wsApiClient.doRequest<CurrencyV5>(new CallGetCurrencyV5(currencyCode))
            .then((response) => {
                const currency = new Currency(response, this.staticHost)
                this.currencyData.set(currencyCode, currency);
                this.currencyCache.delete(currencyCode);
                return currency;
            })
            .catch((error) => {
                this.currencyCache.delete(currencyCode);
                throw error;
            });

        this.currencyCache.set(currencyCode, currencyPromise);
        return currencyPromise;
    }
}

/**
 * Currency data transfer object.
 */
export class Currency {
    /**
     * Currency ID.
     */
    id: number

    /**
     * Currency name.
     */
    name: string

    /**
     * Currency description.
     */
    description: string

    /**
     * Currency symbol ($).
     */
    symbol: string

    /**
     * Currency mask ($%s).
     */
    mask: string

    /**
     * Currency is tradable.
     */
    isTradable: boolean

    /**
     * Currency code
     */
    code: string

    /**
     * Currency unit.
     */
    unit: number

    /**
     * Currency rate.
     */
    rate: number

    /**
     * Currency rate in USD.
     */
    rateUsd: number

    /**
     * Currency min deal amount.
     */
    minDealAmount: number

    /**
     * Currency max deal amount.
     */
    maxDealAmount: number

    /**
     * Currency minor units.
     */
    minorUnits: number

    /**
     * Currency image URL.
     */
    imageUrl: string

    /**
     * Currency is crypto.
     */
    isCrypto: boolean

    /**
     * Currency is inout.
     */
    isInout: boolean

    /**
     * Currency interest rate.
     */
    interestRate: number

    constructor(response: CurrencyV5, staticHost: string) {
        this.id = response.id
        this.name = response.name
        this.description = response.description
        this.symbol = response.symbol
        this.mask = response.mask
        this.isTradable = response.isTradable
        this.code = response.code
        this.unit = response.unit
        this.rate = response.rate
        this.rateUsd = response.rateUsd
        this.minDealAmount = response.minDealAmount
        this.maxDealAmount = response.maxDealAmount
        this.minorUnits = response.minorUnits
        this.imageUrl = `${staticHost}/${response.image}`
        this.isCrypto = response.isCrypto
        this.isInout = response.isInout
        this.interestRate = response.interestRate
    }
}

/**
 * RealTimeChartDataLayer provides real-time and historical candle data for a given activeId and candleSize.
 */
export class RealTimeChartDataLayer {
    private readonly wsApiClient: WsApiClient;
    private readonly candlesFacade: Candles;
    private readonly candlesConsistencyManager: CandlesConsistencyManager;
    private readonly activeId: number;
    private readonly candleSize: number;

    private candles: Candle[] = [];
    private connected: boolean = true;
    private subscribed: boolean = false;
    private loadedFrom: number | null = null;
    private loadedTo: number | null = null;
    private firstCandleFrom: number | null = null;
    private currentReject: ((err: any) => void) | null = null;
    private wsUnsubscribe: null | (() => void) = null;
    private onUpdateObserver: Observable<Candle> = new Observable<Candle>();
    private onConsistencyUpdateObserver: Observable<{ from: number, to: number }> = new Observable<{
        from: number,
        to: number
    }>();
    private candleQueue: {
        from?: number;
        to?: number;
        countBack?: number;
        resolve: (c: Candle[]) => void;
        reject: (e: any) => void
    }[] = [];
    private isProcessingQueue = false;
    private isRecoveringMissedCandles = false;
    private candlesMutationsLock: Promise<void> = Promise.resolve();
    private static readonly MAX_CANDLES_PER_REQUEST = 1000;

    private constructor(
        wsApiClient: WsApiClient,
        wsConnectionState: WsConnectionState,
        consistencyManager: CandlesConsistencyManager,
        candles: Candles,
        activeId: number,
        candleSize: number,
        firstCandleFrom: number | null, // <-- передаём готовое значение
    ) {
        this.wsApiClient = wsApiClient;
        this.candlesFacade = candles;
        this.candlesConsistencyManager = consistencyManager;
        this.activeId = activeId;
        this.candleSize = candleSize;
        this.firstCandleFrom = firstCandleFrom;

        wsConnectionState.subscribeOnStateChanged((state: WsConnectionStateEnum) => {
            switch (state) {
                case WsConnectionStateEnum.Connected:
                    this.connected = true;
                    this.isRecoveringMissedCandles = true;
                    this.loadMissedCandlesOnReconnect().finally(() => {
                        this.isRecoveringMissedCandles = false;
                        this.processQueue().then(() => {
                        });
                    });
                    break;
                case WsConnectionStateEnum.Disconnected:
                case WsConnectionStateEnum.AuthenticationFailed:
                    this.connected = false;
                    this.isProcessingQueue = false;

                    for (const {reject} of this.candleQueue) {
                        reject(new Error('WebSocket disconnected'));
                    }

                    if (this.currentReject) {
                        this.currentReject(new Error('WebSocket disconnected'));
                        this.currentReject = null;
                    }

                    this.candleQueue = [];
                    break;
            }
        });
    }

    public static async create(
        wsApiClient: WsApiClient,
        wsConnectionState: WsConnectionState,
        consistencyManager: CandlesConsistencyManager,
        candles: Candles,
        activeId: number,
        candleSize: number
    ): Promise<RealTimeChartDataLayer> {
        let firstCandleFrom: number | null = null;

        try {
            const response = await wsApiClient.doRequest<QuotesFirstCandlesV1>(
                new CallQuotesGetFirstCandlesV1(activeId)
            );
            const candle = response.candlesBySize?.[candleSize];
            if (candle) firstCandleFrom = candle.from;
        } catch (e) {
            console.warn('Failed to fetch first candle:', e);
        }

        return new RealTimeChartDataLayer(
            wsApiClient,
            wsConnectionState,
            consistencyManager,
            candles,
            activeId,
            candleSize,
            firstCandleFrom
        );
    }

    /**
     * Returns the last candle for the activeId and candleSize.
     */
    getAllCandles(): Candle[] {
        return this.candles;
    }

    /**
     * Returns the first candle timestamp for the activeId and candleSize.
     */
    getFirstCandleFrom(): number | null {
        return this.firstCandleFrom;
    }

    /**
     * Fetch candles for the activeId and candleSize.
     *
     * Limitation: A maximum of 1000 candles can be fetched in a single request.
     * Therefore, the 'from' parameter must be chosen so that the time range between 'from' and 'to'
     * does not exceed 1000 * candleSize seconds.
     *
     * Formula:
     *   (to - from) <= 1000 * candleSize
     *
     * If 'to' is not provided, it defaults to the latest loaded candle or the current time.
     *
     * Example: If candleSize = 60 (1 minute), the time range between 'from' and 'to'
     * must be less than or equal to 60,000 seconds (~16.6 hours).
     *
     * @param from - UNIX timestamp in seconds from which to fetch candles.
     */
    async fetchAllCandles(from: number): Promise<Candle[]> {
        if (this.firstCandleFrom !== null && from < this.firstCandleFrom) {
            from = this.firstCandleFrom;
        }

        return new Promise<Candle[]>((resolve, reject) => {
            this.candleQueue.push({from, resolve, reject});
            this.processQueue();
        });
    }

    /**
     * Fetches candles for the activeId and candleSize within a specified time range.
     *
     * This method should be called iteratively with a maximum of 1000 candles per call (countBack <= 1000).
     * After each call, the "to" value should be updated to candles[0].from - 1 to fetch older data in steps.
     * This approach allows backward pagination of historical candles while avoiding overload or data gaps.
     *
     * @param to - Unix timestamp (in seconds) representing the end of the time range (inclusive).
     * @param countBack - Number of candles to fetch backward from the "to" timestamp.
     * @returns Promise resolving to an array of Candle objects.
     */
    async fetchCandles(to: number, countBack: number): Promise<Candle[]> {
        return new Promise<Candle[]>((resolve, reject) => {
            this.candleQueue.push({countBack, to, resolve, reject});
            this.processQueue();
        });
    }

    private async processQueue() {
        if (this.isProcessingQueue || this.isRecoveringMissedCandles || this.candleQueue.length === 0 || !this.connected) {
            return;
        }

        this.isProcessingQueue = true;

        const {from, to, countBack, resolve, reject} = this.candleQueue.shift()!;
        this.currentReject = reject;

        let onlyRange = false;
        if (to) {
            onlyRange = true;
        }

        try {
            if (from && this.loadedFrom !== null && from >= this.loadedFrom) {
                resolve(this.candles);
            } else {
                let toCurrent = to
                if (!toCurrent) {
                    if (this.loadedFrom) {
                        toCurrent = this.loadedFrom - 1;
                    } else if (this.candles.length > 0) {
                        toCurrent = this.candles[0].from - 1;
                    } else {
                        toCurrent = undefined;
                    }
                }


                const newCandles = await this.candlesFacade.getCandles(this.activeId, this.candleSize, {
                    from,
                    to: toCurrent,
                    count: countBack
                });

                let hasGaps = newCandles.some((c, i, arr) =>
                    i > 0 && c.id - arr[i - 1].id !== 1
                );

                const missingIntervals: { fromId: number; toId: number }[] = [];
                if (newCandles.length > 0 && this.candles.length > 0 && this.loadedFrom !== null) {
                    const currentFirstCandle = this.candles[0];
                    const newLastCandle = newCandles[newCandles.length - 1];

                    const delta = currentFirstCandle.id - newLastCandle.id;
                    const maxDelta = 1000;

                    if (delta > 1) {
                        hasGaps = true

                        if (delta > maxDelta) {
                            const fromIdMissing = currentFirstCandle.id - maxDelta;
                            const toIdMissing = currentFirstCandle.id;

                            missingIntervals.push({fromId: fromIdMissing, toId: toIdMissing});
                        } else {
                            missingIntervals.push({fromId: newLastCandle.id, toId: currentFirstCandle.id})
                        }
                    }
                }

                if (hasGaps) {
                    for (let i = 1; i < newCandles.length; i++) {
                        const prev = newCandles[i - 1];
                        const curr = newCandles[i];
                        const delta = curr.id - prev.id;

                        if (delta > 1) {
                            const fromMissing = prev.id;
                            const toMissing = curr.id;
                            missingIntervals.push({fromId: fromMissing, toId: toMissing});
                        }
                    }

                    this.recoverGapsAsync(missingIntervals).then();
                    this.candles = [...newCandles, ...this.candles];
                    if (!from) {
                        this.loadedFrom = this.candles[0].from;
                    } else {
                        this.loadedFrom = this.loadedFrom !== null ? Math.min(this.loadedFrom, from) : from;
                    }
                    if (onlyRange) {
                        resolve(newCandles)
                    } else {
                        resolve(this.candles);
                    }
                } else {
                    this.candles = [...newCandles, ...this.candles];
                    if (!from) {
                        this.loadedFrom = this.candles[0].from;
                    } else {
                        this.loadedFrom = this.loadedFrom !== null ? Math.min(this.loadedFrom, from) : from;
                    }

                    if (onlyRange) {
                        resolve(newCandles)
                    } else {
                        resolve(this.candles);
                    }
                }
            }
        } catch (error) {
            reject(error);
        } finally {
            this.isProcessingQueue = false;
            this.currentReject = null;
            this.processQueue().then()
        }
    }

    /**
     * Subscribes to real-time updates for the last candle.
     * @param handler
     */
    subscribeOnLastCandleChanged(handler: (candle: Candle) => void) {
        if (!this.subscribed) {
            this.subscribed = true;
            const subscribeCandleGeneratedV1 = new SubscribeCandleGeneratedV1(this.activeId, this.candleSize);

            this.wsApiClient.subscribe<CandleGeneratedV1>(subscribeCandleGeneratedV1, (event: CandleGeneratedV1) => {
                if (event.activeId !== this.activeId || event.size !== this.candleSize) {
                    return
                }

                if (this.connected) {
                    this.handleRealtimeUpdate(event).then()
                }
            }).then(() => {
                this.wsUnsubscribe = () => {
                    this.wsApiClient.unsubscribe(subscribeCandleGeneratedV1).then();
                };

                if (this.onUpdateObserver.observers.length === 0) {
                    this.wsUnsubscribe();
                    this.wsUnsubscribe = null;
                    this.subscribed = false;
                }
            })
        }

        this.onUpdateObserver.subscribe(handler);
    }

    /**
     * Unsubscribes from real-time updates for the last candle.
     * @param handler
     */
    unsubscribeOnLastCandleChanged(handler: (candle: Candle) => void) {
        this.onUpdateObserver.unsubscribe(handler);

        if (this.onUpdateObserver.observers.length === 0 && this.wsUnsubscribe !== null) {
            this.wsUnsubscribe();
            this.wsUnsubscribe = null;
            this.subscribed = false;
        }
    }

    /**
     * Subscribes to consistency updates for the candles.
     * @param handler
     */
    subscribeOnConsistencyRecovered(handler: (data: { from: number, to: number }) => void) {
        this.onConsistencyUpdateObserver.subscribe(handler);
    }

    /**
     * Unsubscribes from consistency updates for the candles.
     * @param handler
     */
    unsubscribeOnConsistencyRecovered(handler: (data: { from: number, to: number }) => void) {
        this.onConsistencyUpdateObserver.unsubscribe(handler);
    }

    private async recoverGapsAsync(missingIntervals: { fromId: number; toId: number }[]) {
        const gapPromises = missingIntervals.map(async ({fromId, toId}) => {
            try {
                const gapCandles = await this.candlesConsistencyManager
                    .fetchCandles(fromId, toId, this.activeId, this.candleSize)

                return ({fromId, toId, gapCandles})
            } catch (err) {
                console.warn(`Failed to fetch gap from ${fromId} to ${toId}:`, err)
                return null
            }
        });

        function findInsertIndex(candles: Candle[], targetTo: number): number {
            let low = 0, high = candles.length;

            while (low < high) {
                const mid = Math.floor((low + high) / 2);
                if (candles[mid].id < targetTo) {
                    low = mid + 1;
                } else {
                    high = mid;
                }
            }

            return low;
        }

        const results = await Promise.all(gapPromises);

        const mutations = results
            .filter((r): r is { fromId: number; toId: number; gapCandles: Candle[] } => !!r)
            .map((result) => {
                const {toId, gapCandles} = result;

                return () => {
                    let insertIndex = findInsertIndex(this.candles, toId);
                    const from = gapCandles[0].from;
                    const to = gapCandles[gapCandles.length - 1].to;

                    if (insertIndex === 0) {
                        this.candles.splice(insertIndex, 1);
                    } else if (insertIndex === this.candles.length) {
                        this.candles.splice(insertIndex - 1, 1);
                        insertIndex -= 1
                    } else {
                        this.candles.splice(insertIndex - 1, 2);
                        insertIndex -= 1
                    }

                    this.candles.splice(insertIndex, 0, ...gapCandles);
                    this.onConsistencyUpdateObserver.notify({from, to});
                };
            });

        for (const mutate of mutations) {
            this.candlesMutationsLock = this.candlesMutationsLock.then(() => {
                mutate();
            });
            await this.candlesMutationsLock;
        }
    }

    private async handleRealtimeUpdate(newCandle: CandleGeneratedV1): Promise<void> {
        const candle = new Candle(newCandle);

        const mutate = async () => {
            const last = this.candles[this.candles.length - 1];

            if (!last) {
                this.candles.push(candle);
            } else if (newCandle.from === last.from) {
                this.candles[this.candles.length - 1] = candle;
            } else if (newCandle.from > last.from) {
                this.candles.push(candle);
                if (this.loadedTo === null || candle.to > this.loadedTo) {
                    this.loadedTo = candle.to;
                }

                const delta = candle.id - last.id;
                if (delta > 1 || (last.at && last.to !== last.at / 1_000_000_000)) {
                    this.recoverGapsAsync([{fromId: last.id, toId: candle.id}]).then()
                }
            } else {
                return;
            }

            this.onUpdateObserver.notify(candle);
        };

        this.candlesMutationsLock = this.candlesMutationsLock.then(() => mutate());
        await this.candlesMutationsLock;
    }

    private buildMissedCandlesRequest(): { from: number; to: number } | null {
        if (this.loadedTo === null) return null;

        const now = Math.floor(this.wsApiClient.currentTime.unixMilliTime / 1000);
        const last = this.candles[this.candles.length - 1];
        const baseFrom = last && this.isOpenCandle(last) ? last.from : this.loadedTo;
        const maxRangeSeconds = RealTimeChartDataLayer.MAX_CANDLES_PER_REQUEST * this.candleSize;

        let from = Math.min(baseFrom, now);
        if (now - from > maxRangeSeconds) {
            from = now - maxRangeSeconds;
        }

        if (this.firstCandleFrom !== null && from < this.firstCandleFrom) {
            from = this.firstCandleFrom;
        }

        if (from >= now) {
            return null;
        }

        return {from, to: now};
    }

    private buildMissedCandlesFallbackRequest(): { to: number; count: number } {
        return {
            to: Math.floor(this.wsApiClient.currentTime.unixMilliTime / 1000),
            count: RealTimeChartDataLayer.MAX_CANDLES_PER_REQUEST,
        };
    }

    private isOpenCandle(candle: Candle): boolean {
        return candle.at !== undefined && candle.to > candle.at / 1_000_000_000;
    }

    private isRequestErrorWithStatus(error: unknown, status: number): boolean {
        return error instanceof Error && (error as Error & { status?: number }).status === status;
    }

    private errorDetails(error: unknown): unknown {
        return error instanceof Error ? (error as Error & { details?: unknown }).details : undefined;
    }

    private logMissedCandlesRecoveryError(
        error: unknown,
        recoveryRequest: { from: number; to: number } | null,
        fallbackRequest?: { to: number; count: number }
    ) {
        console.error('Failed to load missed candles after reconnect:', {
            activeId: this.activeId,
            candleSize: this.candleSize,
            recoveryRequest,
            fallbackRequest,
            error,
            details: this.errorDetails(error),
        });
    }

    private async loadMissedCandlesOnReconnect() {
        const recoveryRequest = this.buildMissedCandlesRequest();
        if (!recoveryRequest) return;

        try {
            let newCandles: Candle[];
            try {
                newCandles = await this.candlesFacade.getCandles(this.activeId, this.candleSize, recoveryRequest);
            } catch (error) {
                if (!this.isRequestErrorWithStatus(error, 4220)) {
                    this.logMissedCandlesRecoveryError(error, recoveryRequest);
                    return;
                }

                const fallbackRequest = this.buildMissedCandlesFallbackRequest();
                try {
                    newCandles = await this.candlesFacade.getCandles(this.activeId, this.candleSize, fallbackRequest);
                } catch (fallbackError) {
                    this.logMissedCandlesRecoveryError(fallbackError, recoveryRequest, fallbackRequest);
                    return;
                }
            }

            if (!this.connected) {
                return;
            }

            const hasGaps = newCandles.some((c, i, arr) =>
                i > 0 && c.id - arr[i - 1].id !== 1
            );

            if (hasGaps) {
                const missingIntervals: { fromId: number; toId: number }[] = [];

                for (let i = 1; i < newCandles.length; i++) {
                    const prev = newCandles[i - 1];
                    const curr = newCandles[i];
                    const delta = curr.id - prev.id;

                    if (delta > 1 && delta <= RealTimeChartDataLayer.MAX_CANDLES_PER_REQUEST) {
                        const fromIdMissing = prev.id;
                        const toIdMissing = curr.id;
                        missingIntervals.push({fromId: fromIdMissing, toId: toIdMissing});
                    }
                }

                this.recoverGapsAsync(missingIntervals).then();
            }

            this.candlesMutationsLock = this.candlesMutationsLock.then(() => {
                for (const candle of newCandles) {
                    const existingIndex = this.candles.findIndex(c => c.from === candle.from);

                    if (existingIndex !== -1) {
                        this.candles[existingIndex] = candle;
                    } else {
                        this.candles.push(candle);
                    }

                    if (this.loadedTo === null || candle.to > this.loadedTo) {
                        this.loadedTo = candle.to;
                    }

                    this.onUpdateObserver.notify(candle);
                }
            });
            await this.candlesMutationsLock;
        } catch (error) {
            this.logMissedCandlesRecoveryError(error, recoveryRequest);
        }
    }
}

class CandlesConsistencyManager {
    private readonly candlesFacade: Candles;
    private isProcessingQueue = false;
    private connected: boolean = true;
    private readonly maxRetries = 10;
    private candleQueue: {
        fromId: number;
        toId: number,
        activeId: number,
        candleSize: number;
        retries: number;
        resolve: (c: Candle[]) => void;
        reject: (e: any) => void
    }[] = [];
    private currentQueueElement: typeof this.candleQueue[number] | null = null;

    constructor(wsConnectionState: WsConnectionState, candles: Candles) {
        this.candlesFacade = candles;

        wsConnectionState.subscribeOnStateChanged((state: WsConnectionStateEnum) => {
            switch (state) {
                case WsConnectionStateEnum.Connected:
                    this.connected = true;
                    this.processQueue().then();
                    break;
                case WsConnectionStateEnum.Disconnected:
                case WsConnectionStateEnum.AuthenticationFailed:
                    this.connected = false;
                    this.isProcessingQueue = false;
                    break;
            }
        });
    }

    fetchCandles(fromId: number, toId: number, activeId: number, candleSize: number): Promise<Candle[]> {
        return new Promise<Candle[]>((resolve, reject) => {
            this.candleQueue.push({fromId, toId, activeId, candleSize, retries: 0, resolve, reject});
            this.processQueue().then()
        });
    }

    private async processQueue() {
        if (this.isProcessingQueue || this.candleQueue.length === 0 || !this.connected) {
            return;
        }

        this.isProcessingQueue = true;

        const element = this.candleQueue.shift()!;
        this.currentQueueElement = element;

        const {fromId, toId, activeId, candleSize, retries, resolve, reject} = element;
        const delay = Math.min(100 * 2 ** retries, 10000);
        const jitter = Math.random() * 100;

        try {
            const candles = await this.candlesFacade.getCandles(activeId, candleSize, {fromId, toId});
            let hasGaps = candles.some((c, i, arr) =>
                i > 0 && c.id - arr[i - 1].id !== 1
            );

            const firstCandle = candles[0];
            const lastCandle = candles[candles.length - 1];

            if (!hasGaps && firstCandle.id !== fromId || lastCandle.id !== toId) {
                hasGaps = true
            }

            if (hasGaps || candles.length === 0) {
                if (retries < this.maxRetries) {
                    setTimeout(() => {
                        this.candleQueue.unshift({...element, retries: retries + 1});
                        this.processQueue().then();
                    }, delay + jitter);
                } else {
                    reject(new Error(`Candles have gaps. Max retries reached (${this.maxRetries})`));
                }
            } else {
                resolve(candles);
            }
        } catch (error) {
            if (retries < this.maxRetries) {
                setTimeout(() => {
                    this.candleQueue.unshift({...element, retries: retries + 1});
                    this.processQueue().then();
                }, delay + jitter);
            } else {
                reject(new Error(`Failed to fetch candles after ${this.maxRetries} retries: ${error}`));
            }
        } finally {
            this.isProcessingQueue = false;
            this.currentQueueElement = null;
            setTimeout(() => this.processQueue(), 0);
        }
    }
}

/**
 * Don't use this class directly from your code. Use {@link ClientSdk.quotes} static method instead.
 *
 * Quotes facade class. Stores information about quotes (market data). Keeps quotes' information up to date.
 */
export class Quotes {
    /**
     * Instance of WebSocket API client.
     * @private
     */
    private wsApiClient: WsApiClient

    /**
     * Quotes current state.
     * @private
     */
    private currentQuotes: Map<number, CurrentQuote> = new Map<number, CurrentQuote>()

    /**
     * Creates class instance.
     * @param wsApiClient - Instance of WebSocket API client.
     * @internal
     * @private
     */
    public constructor(wsApiClient: WsApiClient) {
        this.wsApiClient = wsApiClient
    }

    /**
     * Returns refreshable current quote instance for specified active.
     * @param activeId - Active ID for which the current quote is requested.
     */
    public async getCurrentQuoteForActive(activeId: number): Promise<CurrentQuote> {
        if (this.currentQuotes.has(activeId)) {
            return this.currentQuotes.get(activeId)!
        }

        const currentQuote = new CurrentQuote()
        this.currentQuotes.set(activeId, currentQuote)

        await this.wsApiClient.subscribe<QuoteGeneratedV2>(new SubscribeQuoteGeneratedV2(activeId), (event: QuoteGeneratedV2) => {
            if (event.activeId !== activeId) {
                return
            }
            currentQuote.update(event)
        })

        return currentQuote
    }
}

/**
 * Active's current quote refreshable class.
 */
export class CurrentQuote {
    /**
     * Current quote's active ID.
     */
    public activeId: number | undefined

    /**
     * Current quote's time.
     */
    public time: Date | undefined

    /**
     * Current quote's ask (offer) price.
     */
    public ask: number | undefined

    /**
     * Current quote's bid price.
     */
    public bid: number | undefined

    /**
     * Current quote's middle price between ask and bid. `value=(ask+bid)/2`. This price is used for buy/expire option's orders.
     */
    public value: number | undefined

    /**
     * Current quote's phase.
     *
     * `T` - quote is inside regular trading session.
     *
     * `C` - quote is outside any trading session.
     */
    public phase: string | undefined

    /**
     * Position updates observer.
     * @private
     */
    private onUpdateObserver: Observable<CurrentQuote> = new Observable<CurrentQuote>()

    /**
     * Adds specified callback to current quote update subscribers' list.
     * @param callback - Callback will be called for every change of current quote.
     */
    public subscribeOnUpdate(callback: CallbackForCurrentQuoteUpdate): void {
        this.onUpdateObserver.subscribe(callback)
    }

    /**
     * Removes specified callback from current quote update subscribers' list.
     * @param callback - Callback for remove.
     */
    public unsubscribeOnUpdate(callback: CallbackForCurrentQuoteUpdate): void {
        this.onUpdateObserver.unsubscribe(callback)
    }

    /**
     * Updates current quote from DTO.
     * @param msg - Current quote data transfer object.
     * @private
     */
    update(msg: {
        /**
         * Active ID.
         */
        activeId: number,

        /**
         * Quote UNIX time.
         */
        time: number,

        /**
         * Quote ask (offer) price.
         */
        ask: number,

        /**
         * Quote bid price.
         */
        bid: number,

        /**
         * Quote middle price.
         */
        value: number,

        /**
         * Quote trading phase.
         */
        phase: string
    }): void {
        this.activeId = msg.activeId
        this.time = new Date(msg.time)
        this.ask = msg.ask
        this.bid = msg.bid
        this.value = msg.value
        this.phase = msg.phase

        this.onUpdateObserver.notify(this)
    }
}

/**
 * Callback for handle current quote update.
 */
export type CallbackForCurrentQuoteUpdate = (currentQuote: CurrentQuote) => void;

/**
 * Shared, de-duplicated exchange rates facade backing the margin calculation. Internal — not exposed
 * on the public API. Guarantees at most one server subscription to the
 * `exchange-rates.exchange-rate-generated` 2.0 stream per directed currency pair, regardless of how
 * many callers (e.g. margin instruments) request the same pair.
 * @internal
 */
class ExchangeRates {
    /**
     * Instance of WebSocket API client.
     * @private
     */
    private wsApiClient: WsApiClient

    /**
     * Current exchange rates state, keyed by the directed pair `${base}/${quote}` (uppercased).
     * @private
     */
    private currentExchangeRates: Map<string, CurrentExchangeRate> = new Map<string, CurrentExchangeRate>()

    /**
     * Creates class instance.
     * @param wsApiClient - Instance of WebSocket API client.
     * @internal
     * @private
     */
    public constructor(wsApiClient: WsApiClient) {
        this.wsApiClient = wsApiClient
    }

    /**
     * Returns refreshable current exchange rate instance for the specified directed currency pair.
     * The first caller for a pair subscribes to the server stream; subsequent callers for the same
     * pair share the same {@link CurrentExchangeRate} instance and trigger no additional subscription.
     * @param baseCurrency - Base currency code (ISO 4217), e.g. `EUR`.
     * @param quoteCurrency - Quote currency code (ISO 4217), e.g. `USD`.
     */
    public async getCurrentExchangeRate(baseCurrency: string, quoteCurrency: string): Promise<CurrentExchangeRate> {
        const base = baseCurrency.toUpperCase()
        const quote = quoteCurrency.toUpperCase()
        const key = `${base}/${quote}`

        if (this.currentExchangeRates.has(key)) {
            return this.currentExchangeRates.get(key)!
        }

        const currentExchangeRate = new CurrentExchangeRate()
        // Registered synchronously, before the await below, so concurrent callers for the same pair
        // hit the cache and never issue a second subscription.
        this.currentExchangeRates.set(key, currentExchangeRate)

        await this.wsApiClient.subscribe<ExchangeRateGeneratedV2>(
            new SubscribeExchangeRateGeneratedV2(base, quote),
            (event: ExchangeRateGeneratedV2) => {
                if (event.baseCurrency !== base || event.quoteCurrency !== quote) {
                    return
                }
                currentExchangeRate.update(event)
            }
        )

        return currentExchangeRate
    }
}

/**
 * Refreshable current exchange rate for a directed currency pair (base/quote).
 * @internal
 */
class CurrentExchangeRate {
    /**
     * Base currency code (ISO 4217).
     */
    public baseCurrency: string | undefined

    /**
     * Quote currency code (ISO 4217).
     */
    public quoteCurrency: string | undefined

    /**
     * Exchange rate ask (offer) price.
     */
    public ask: number | undefined

    /**
     * Exchange rate bid price.
     */
    public bid: number | undefined

    /**
     * Time the rate was last changed.
     */
    public changedAt: Date | undefined

    /**
     * Exchange rate updates observer.
     * @private
     */
    private onUpdateObserver: Observable<CurrentExchangeRate> = new Observable<CurrentExchangeRate>()

    /**
     * Adds specified callback to exchange rate update subscribers' list.
     * @param callback - Callback will be called for every change of the exchange rate.
     */
    public subscribeOnUpdate(callback: CallbackForCurrentExchangeRateUpdate): void {
        this.onUpdateObserver.subscribe(callback)
    }

    /**
     * Removes specified callback from exchange rate update subscribers' list.
     * @param callback - Callback for remove.
     */
    public unsubscribeOnUpdate(callback: CallbackForCurrentExchangeRateUpdate): void {
        this.onUpdateObserver.unsubscribe(callback)
    }

    /**
     * Updates exchange rate from DTO.
     * @param msg - Exchange rate data transfer object.
     * @private
     */
    update(msg: ExchangeRateGeneratedV2): void {
        this.baseCurrency = msg.baseCurrency
        this.quoteCurrency = msg.quoteCurrency
        this.ask = msg.ask
        this.bid = msg.bid
        this.changedAt = new Date(msg.changedAt)

        this.onUpdateObserver.notify(this)
    }
}

/**
 * Callback for handle current exchange rate update.
 * @internal
 */
type CallbackForCurrentExchangeRateUpdate = (currentExchangeRate: CurrentExchangeRate) => void;

/**
 * Don't use this class directly from your code. Use the following methods instead:
 *
 * * {@link ClientSdk.chats}
 *
 * Chats facade class. Provides access to chat rooms and real-time chat messages.
 */
export class Chats {
    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Cached list of available chat rooms.
     * @private
     */
    private chatRooms: ChatRoom[] = []

    /**
     * Active chat subscriptions keyed by room ID.
     * @private
     */
    private activeSubscriptions: Map<string, SubscribeChatMessagePublicGenerated> = new Map()

    /**
     * Chat message observers keyed by room ID.
     * @private
     */
    private messageObservers: Map<string, Observable<ChatMessage>> = new Map()

    /**
     * Creates class instance.
     * @param wsApiClient - Instance of WebSocket API client.
     * @internal
     * @private
     */
    private constructor(wsApiClient: WsApiClient) {
        this.wsApiClient = wsApiClient
    }

    /**
     * Creates and initializes Chats facade. Fetches available chat rooms on creation.
     * @param wsApiClient - Instance of WebSocket API client.
     * @internal
     */
    static async create(wsApiClient: WsApiClient): Promise<Chats> {
        const instance = new Chats(wsApiClient)
        await instance.fetchChatRooms()
        return instance
    }

    /**
     * Fetches list of available chat rooms from the server.
     * @private
     */
    private async fetchChatRooms(): Promise<void> {
        const response = await this.wsApiClient.doRequest<ChatRoomResponse>(new CallRequestChatRoom())
        this.chatRooms = response.rooms
    }

    /**
     * Returns the cached list of available chat rooms.
     */
    public getChatRooms(): ReadonlyArray<ChatRoom> {
        return this.chatRooms
    }

    /**
     * Subscribes to real-time messages for the specified chat room.
     * @param chatId - Chat room ID to subscribe to.
     * @param callback - Callback that will be called for each incoming message batch.
     */
    public async subscribeChat(chatId: string, callback: CallbackForChatMessageEvent): Promise<void> {
        if (!this.messageObservers.has(chatId)) {
            this.messageObservers.set(chatId, new Observable<ChatMessage>())

            const subscribeRequest = new SubscribeChatMessagePublicGenerated(chatId)
            this.activeSubscriptions.set(chatId, subscribeRequest)

            await this.wsApiClient.subscribe<ChatMessageEvent>(subscribeRequest, (event: ChatMessageEvent) => {
                const observer = this.messageObservers.get(chatId)
                if (observer) {
                    event.messages.forEach((message) => {
                        observer.notify(message)
                    })
                }
            })
        }

        this.messageObservers.get(chatId)!.subscribe(callback)
    }

    /**
     * Unsubscribes a specific callback from chat room messages.
     * If no callbacks remain, the WebSocket subscription is also removed.
     * @param chatId - Chat room ID to unsubscribe from.
     * @param callback - The callback to remove.
     */
    public async unsubscribeChat(chatId: string, callback: CallbackForChatMessageEvent): Promise<void> {
        const observer = this.messageObservers.get(chatId)
        if (!observer) {
            return
        }

        observer.unsubscribe(callback)

        if (observer.observers.length === 0) {
            const subscribeRequest = this.activeSubscriptions.get(chatId)
            if (subscribeRequest) {
                await this.wsApiClient.unsubscribe<ChatMessageEvent>(subscribeRequest)
                this.activeSubscriptions.delete(chatId)
            }
            this.messageObservers.delete(chatId)
        }
    }

    /**
     * Cleans up all active chat subscriptions.
     */
    public close(): void {
        for (const [, subscribeRequest] of this.activeSubscriptions) {
            this.wsApiClient.unsubscribe<ChatMessageEvent>(subscribeRequest)
        }
        this.activeSubscriptions.clear()
        this.messageObservers.clear()
    }
}

/**
 * Callback for handling chat message events.
 */
export type CallbackForChatMessageEvent = (event: ChatMessage) => void;

/**
 * Chat room information.
 */
export class ChatRoom {
    /**
     * Chat room ID.
     */
    public readonly id: string

    /**
     * Chat room type (e.g. "global", "notification", "support").
     */
    public readonly type: string

    /**
     * Chat room locale (e.g. "en_US") or null.
     */
    public readonly locale: string | null

    /**
     * Chat room subject.
     */
    public readonly subject: string

    /**
     * Chat room internal name.
     */
    public readonly name: string

    /**
     * Localized chat room name.
     */
    public readonly nameLoc: string

    /**
     * Chat room icon URL.
     */
    public readonly icon: string

    /**
     * Chat room icon 2x URL.
     */
    public readonly icon2x: string

    /**
     * Whether the chat uses real names for senders.
     */
    public readonly useRealName: boolean

    /**
     * Whether the chat is public.
     */
    public readonly isPublic: boolean

    /**
     * Whether writing to the chat is allowed.
     */
    public readonly isWrite: boolean

    /**
     * Whether the chat is regulated.
     */
    public readonly isRegulated: boolean | null

    /**
     * Whether there are unread messages.
     */
    public readonly isUnreadMessages: boolean

    /**
     * Last read message ID.
     */
    public readonly lastReadMessageId: string | number

    /**
     * Number of online users in the chat.
     */
    public readonly onlineUsers: number

    constructor(data: any) {
        this.id = data.id
        this.type = data.type
        this.locale = data.locale
        this.subject = data.subject
        this.name = data.name
        this.nameLoc = data.name_loc
        this.icon = data.icon
        this.icon2x = data.icon_2x
        this.useRealName = data.use_real_name
        this.isPublic = data.is_public
        this.isWrite = data.is_write
        this.isRegulated = data.is_regulated
        this.isUnreadMessages = data.is_unread_messages
        this.lastReadMessageId = data.last_read_message_id
        this.onlineUsers = data.online_users
    }
}

/**
 * Incoming chat message event containing one or more messages.
 */
export class ChatMessageEvent {
    /**
     * Array of chat messages received in this event.
     */
    public readonly messages: ChatMessage[]

    constructor(data: any) {
        this.messages = []
        if (data.data && Array.isArray(data.data)) {
            for (const item of data.data) {
                this.messages.push(new ChatMessage(item))
            }
        }
    }
}

/**
 * Individual chat message.
 */
export class ChatMessage {
    /**
     * Message ID.
     */
    public readonly id: string

    /**
     * Room ID this message belongs to.
     */
    public readonly roomId: string

    /**
     * Message type.
     */
    public readonly type: string

    /**
     * Message text content.
     */
    public readonly text: string

    /**
     * Sender display name.
     */
    public readonly sender: string

    /**
     * Sender user ID.
     */
    public readonly senderId: number

    /**
     * Sender country flag code.
     */
    public readonly senderFlag: string

    /**
     * Sender avatar URL.
     */
    public readonly senderAvatarUrl: string

    /**
     * Whether the sender is a VIP user.
     */
    public readonly isSenderVip: boolean

    /**
     * Whether the sender is a professional.
     */
    public readonly isSenderProfessional: boolean

    /**
     * Whether the sender is an admin.
     */
    public readonly isSenderAdmin: boolean

    /**
     * Whether the sender is a system account.
     */
    public readonly isSenderSystem: boolean

    /**
     * Message timestamp in milliseconds.
     */
    public readonly date: Date

    /**
     * Whether the message has been removed.
     */
    public readonly removed: boolean

    /**
     * Whether the message is visible to author only.
     */
    public readonly authorOnly: boolean

    /**
     * Message attachments.
     */
    public readonly attachments: any[]

    /**
     * Previous message ID in the room.
     */
    public readonly previousId: string | null

    constructor(data: any) {
        this.id = data.id
        this.roomId = data.room_id
        this.type = data.type
        this.text = data.text
        this.sender = data.sender
        this.senderId = data.sender_id
        this.senderFlag = data.sender_flag
        this.senderAvatarUrl = data.sender_avatar_url
        this.isSenderVip = data.is_sender_vip
        this.isSenderProfessional = data.is_sender_professional
        this.isSenderAdmin = data.is_sender_admin
        this.isSenderSystem = data.is_sender_system
        this.date = new Date(data.date)
        this.removed = data.removed
        this.authorOnly = data.author_only
        this.attachments = data.attachments || []
        this.previousId = data.previous_id || null
    }
}

// endregion

/**
 * Don't use this class directly from your code. Use the following methods instead:
 *
 * * {@link ClientSdk.positions}
 *
 * Positions facade class. Stores information about opened positions. Keeps positions' information up to date.
 */
export class Positions {
    /**
     * Positions current state.
     * @private
     */
    private positions: Map<number, Position> = new Map<number, Position>()

    /**
     * Positions history.
     * @private
     */
    private positionsHistoryFacade: PositionsHistory | undefined

    /**
     * Positions' history array.
     * @private
     */
    private positionsHistory: Position[] = []

    /**
     * Positions' IDs cache.
     * @private
     */
    private positionsIds: Map<string, number> = new Map<string, number>()

    /**
     * Positions updates observer.
     * @private
     */
    private onUpdatePositionObserver: Observable<Position> = new Observable<Position>()

    /**
     * Timer for periodical actives list update.
     * @private
     */
    private intervalId: NodeJS.Timeout | undefined

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private wsApiClient: WsApiClient | undefined

    /**
     * Actives facade.
     * @private
     */
    private actives: Actives | undefined

    /**
     * Digital options facade.
     * @private
     */
    private digitalOptions: DigitalOptions | undefined

    /**
     * List of supported instrument types.
     * @private
     */
    private instrumentTypes: string[] = getAllPositionInstrumentTypes()

    /**
     * Just private constructor. Just private constructor. Use {@link Positions.create create} instead.
     * @internal
     * @private
     */
    private constructor() {
    }

    /**
     * Subscribes on opened positions' updates, requests current state of opened positions, puts the current state to instance of class Positions and returns it.
     * @param wsApiClient - Instance of WebSocket API client.
     * @param userId - User's identification number.
     * @param actives - Actives facade.
     */
    public static async create(wsApiClient: WsApiClient, userId: number, actives: Actives, state: WsConnectionState): Promise<Positions> {
        const positionsFacade = new Positions()
        positionsFacade.actives = actives
        positionsFacade.wsApiClient = wsApiClient
        positionsFacade.positionsHistoryFacade = new PositionsHistory(wsApiClient, userId, positionsFacade.positionsHistory)
        await positionsFacade.syncOldActivePositions()
        await positionsFacade.subscribePositionChanged(userId)
        await positionsFacade.subscribePositionsState()
        await positionsFacade.subscribePositions()

        state.subscribeOnStateChanged(((state) => {
            if (state === WsConnectionStateEnum.Connected) {
                positionsFacade.syncOldActivePositions()
            }
        }));

        positionsFacade.intervalId = setInterval(async () => {
            await positionsFacade.subscribePositions()
        }, 60000)

        return positionsFacade
    }

    /**
     * Subscribes on position's updates.
     *
     * @private
     */
    private async subscribePositionChanged(userId: number): Promise<void> {
        await this.wsApiClient!.subscribe<PortfolioPositionChangedV3>(
            new SubscribePortfolioPositionChangedV3(userId),
            (event: PortfolioPositionChangedV3) => {
                this.syncPositionFromEvent(event);
            }
        );
    }

    /**
     * Subscribes on positions states updates.
     * @private
     */
    private async subscribePositionsState(): Promise<void> {
        this.wsApiClient!.subscribe<PortfolioPositionsStateV1>(new SubscribePortfolioPositionsStateV1(),
            (event: PortfolioPositionsStateV1) => {
                this.syncPositionsStateFromEvent(event)
            }).then(() => {
        })
    }

    /**
     * Synchronizes old active positions.
     * @private
     */
    private async syncOldActivePositions(): Promise<void> {
        const previousIds = new Set<number>(this.positions.keys())
        const receivedIds = new Set<number>()

        let offset = 0
        const limit = 30
        for (; ;) {
            const positionsPage = await this.wsApiClient!.doRequest<PortfolioPositionsV4>(
                new CallPortfolioGetPositionsV4(this.instrumentTypes, limit, offset)
            )

            for (const raw of positionsPage.positions) {
                receivedIds.add(raw.externalId)
                this.syncPositionFromResponse(raw)
            }

            if (positionsPage.positions.length < positionsPage.limit) {
                break
            }

            offset += limit
        }

        const missingIds = [...previousIds].filter(id => !receivedIds.has(id))
        for (const id of missingIds) {
            try {
                const position = await this.positionsHistoryFacade?.getPositionHistory(id)
                if (!position) {
                    continue
                }

                this.syncPosition(position)
            } catch (e) {
                // console.warn(`Position ${id} not found in history`, e)
            }
        }
    }

    /**
     * @deprecated. Use {@link Positions.getOpenedPositions} instead.
     * Returns list of all positions.
     */
    public getAllPositions(): Position[] {
        const list = []

        for (const [index] of this.positions) {
            list.push(this.positions.get(index)!)
        }

        return list
    }

    /**
     * Returns list of opened positions.
     */
    public getOpenedPositions(): Position[] {
        const list = []

        for (const [index] of this.positions) {
            list.push(this.positions.get(index)!)
        }

        return list
    }

    /**
     * Returns positions history.
     */
    public getPositionsHistory(): PositionsHistory {
        if (!this.positionsHistoryFacade) {
            throw new Error("Positions history facade is not available")
        }

        return this.positionsHistoryFacade
    }

    /**
     * Checks if a given order ID matches any of the order IDs associated with a position.
     * @param orderId
     * @param position
     */
    public isOrderMatchingPosition(orderId: number, position: Position): boolean {
        return position.orderIds.includes(orderId)
    }

    /**
     * Adds specified callback to position update subscribers' list.
     * @param callback - Callback will be called for every change of position.
     */
    public subscribeOnUpdatePosition(callback: CallbackForPositionUpdate): void {
        this.onUpdatePositionObserver.subscribe(callback)
    }

    /**
     * Removes specified callback from position update subscribers' list.
     * @param callback - Callback for remove.
     */
    public unsubscribeOnUpdatePosition(callback: CallbackForPositionUpdate): void {
        this.onUpdatePositionObserver.unsubscribe(callback)
    }

    /**
     * Updates instance from DTO.
     * @param msg - Positions state data transfer object.
     * @private
     */
    private syncPositionsStateFromEvent(msg: PortfolioPositionsStateV1): void {
        for (const index in msg.positions) {
            const key = `${msg.positions[index].instrumentType}-${msg.positions[index].internalId}`
            const externalId = this.positionsIds.get(key)
            if (!externalId) {
                continue
            }

            const position = this.positions.get(externalId)
            if (!position) {
                continue
            }

            position.syncFromStateEvent(msg.positions[index])
            this.onUpdatePositionObserver.notify(position)
        }
    }

    /**
     * Updates instance from DTO.
     * @param msg - Position data transfer object.
     * @private
     */
    private syncPositionFromResponse(msg: PortfolioPositionsV4Position): void {
        const isNewPosition = !this.positions.has(msg.externalId)
        if (isNewPosition) {
            const position = new Position(this.wsApiClient!)
            position.externalId = msg.externalId
            this.positions.set(msg.externalId, position)
            const key = `${msg.instrumentType}-${msg.internalId}`
            this.positionsIds.set(key, msg.externalId)
        }

        const position = this.positions.get(msg.externalId)!
        position.syncFromResponse(msg)
        this.onUpdatePositionObserver.notify(position)

        if (isNewPosition) {
            this.subscribePositions().then()
        }

        if (!position.active && position.activeId) {
            this.actives!.getActive(position.activeId).then((active) => {
                position.active = active
            })
        }

        if (position.status === "closed") {
            this.positions.delete(msg.externalId)
            this.positionsIds.delete(`${msg.instrumentType}-${msg.internalId}`)
            this.positionsHistory.unshift(position)
        }
    }

    /**
     * Updates instance from DTO.
     * @param position - Position object.
     * @private
     */
    private syncPosition(position: Position): void {
        const isNewPosition = !this.positions.has(position.externalId!)
        if (isNewPosition) {
            this.positions.set(position.externalId!, position)
            const key = `${position.instrumentType}-${position.internalId}`
            this.positionsIds.set(key, position.externalId!)
        }

        this.onUpdatePositionObserver.notify(position)

        if (isNewPosition) {
            this.subscribePositions().then()
        }

        if (!position.active && position.activeId) {
            this.actives!.getActive(position.activeId).then((active) => {
                position.active = active
            })
        }

        if (position.status === "closed") {
            this.positions.delete(position.externalId!)
            this.positionsIds.delete(`${position.instrumentType}-${position.internalId}`)
            this.positionsHistory.unshift(position)
        }
    }

    /**
     * Updates instance from DTO.
     * @param msg - Position data transfer object.
     * @private
     */
    private syncPositionFromEvent(msg: PortfolioPositionChangedV3): void {
        const isNewPosition = !this.positions.has(msg.externalId)
        if (isNewPosition) {
            const position = new Position(this.wsApiClient!)
            position.externalId = msg.externalId
            this.positions.set(msg.externalId, position)
            const key = `${msg.instrumentType}-${msg.internalId}`
            this.positionsIds.set(key, msg.externalId)
        }

        const position = this.positions.get(msg.externalId)!
        position.syncFromEvent(msg)
        this.onUpdatePositionObserver.notify(position)

        if (isNewPosition) {
            this.subscribePositions().then()
        }

        if (!position.active && position.activeId) {
            this.actives!.getActive(position.activeId).then((active) => {
                position.active = active
            })
        }

        if (position.status === "closed") {
            this.positions.delete(msg.externalId)
            this.positionsIds.delete(`${msg.instrumentType}-${msg.internalId}`)
            this.positionsHistory.unshift(position)
        }
    }

    private async subscribePositions(): Promise<void> {
        const internalIds: string[] = [];
        for (const position of this.positions.values()) {
            if (position.status === "open") {
                internalIds.push(position.internalId!)
            }
        }

        if (internalIds.length === 0) {
            return
        }

        await this.wsApiClient!.doRequest<Result>(
            new CallPortfolioSubscribePositions("frequent", internalIds)).then(() => {
        })
    }

    /**
     * Closes the instance.
     */
    public close() {
        if (this.intervalId) {
            clearInterval(this.intervalId)
        }
    }
}

/**
 * Don't use this class directly from your code. Use the following methods instead:
 *
 * * {@link ClientSdk.orders}
 *
 * Orders facade class. Stores information about opened orders. Keeps order's information up to date.
 */
export class Orders {
    /**
     * Orders current state.
     * @private
     */
    private orders: Map<number, Order> = new Map<number, Order>()

    /**
     * Orders updates observer.
     * @private
     */
    private onUpdateOrderObserver: Observable<Order> = new Observable<Order>()

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private wsApiClient: WsApiClient | undefined

    /**
     * List of supported instrument types.
     * @private
     */
    private instrumentTypes: string[] = ["digital-option", "marginal-cfd", "marginal-crypto", "marginal-forex"]


    /**
     * Just private constructor. Just private constructor. Use {@link Orders.create create} instead.
     * @internal
     * @private
     */
    private constructor() {
    }

    /**
     * Subscribes on opened order's updates, requests current state of opened order's, puts the current state to instance of class Orders and returns it.
     * @param wsApiClient - Instance of WebSocket API client.
     * @param userId
     * @param balanceIds
     */
    public static async create(wsApiClient: WsApiClient, userId: number, balanceIds: number[]): Promise<Orders> {
        const ordersFacade = new Orders()
        ordersFacade.wsApiClient = wsApiClient

        for (const index in ordersFacade.instrumentTypes) {
            await ordersFacade.subscribeOrderChanged(userId, ordersFacade.instrumentTypes[index])
        }

        for (const index in balanceIds) {
            await ordersFacade.syncOldActiveOrders(balanceIds[index])
        }

        return ordersFacade
    }

    /**
     * Subscribes on order's updates.
     *
     * @private
     */
    private async subscribeOrderChanged(userId: number, instrumentType: string): Promise<void> {
        await this.wsApiClient!.subscribe<PortfolioOrderChangedV2>(
            new SubscribePortfolioOrderChangedV2(userId, instrumentType),
            (event: PortfolioOrderChangedV2) => {
                if (event.instrumentType === instrumentType) {
                    this.syncOrderFromEvent(event)
                }
            }
        );
    }

    /**
     * Synchronizes old active orders.
     * @private
     */
    private async syncOldActiveOrders(userBalanceId: number): Promise<void> {
        const ordersPage = await this.wsApiClient!.doRequest<PortfolioOrdersV2>(
            new CallPortfolioGetOrdersV2(userBalanceId)
        )

        for (const index in ordersPage.orders) {
            this.syncOrderFromResponse(ordersPage.orders[index])
        }
    }

    /**
     * Returns list of all orders.
     */
    public getAllOrders(): Order[] {
        const list = []

        for (const [index] of this.orders) {
            list.push(this.orders.get(index)!)
        }

        return list
    }

    /**
     * Checks if a given position associated with an order.
     * @param position
     * @param order
     */
    public isPositionMatchingOrder(position: Position, order: Order): boolean {
        return order.positionId === position.internalId
    }

    /**
     * Adds specified callback to order update subscribers' list.
     * @param callback - Callback will be called for every change of order.
     */
    public subscribeOnUpdateOrder(callback: CallbackForOrderUpdate): void {
        this.onUpdateOrderObserver.subscribe(callback)
    }

    /**
     * Removes specified callback from order update subscribers' list.
     * @param callback - Callback for remove.
     */
    public unsubscribeOnUpdateOrder(callback: CallbackForOrderUpdate): void {
        this.onUpdateOrderObserver.unsubscribe(callback)
    }

    /**
     * Updates instance from DTO.
     * @param msg - Order data transfer object.
     * @private
     */
    private syncOrderFromResponse(msg: PortfolioOrdersV2Order): void {
        if (msg.id === undefined) {
            return
        }

        const isNewOrder = !this.orders.has(msg.id)
        if (isNewOrder) {
            const order = new Order(this.wsApiClient!)
            this.orders.set(msg.id, order)
        }

        const order = this.orders.get(msg.id)!
        order.syncFromResponse(msg)
        this.onUpdateOrderObserver.notify(order)
    }

    /**
     * Updates instance from DTO.
     * @param msg - Order data transfer object.
     * @private
     */
    private syncOrderFromEvent(msg: PortfolioOrderChangedV2): void {
        if (msg.id === undefined) {
            return
        }

        const isNewOrder = !this.orders.has(msg.id)
        if (isNewOrder) {
            const order = new Order(this.wsApiClient!)
            this.orders.set(msg.id, order)
        }

        const order = this.orders.get(msg.id)!
        order.syncFromEvent(msg)
        this.onUpdateOrderObserver.notify(order)

        if (order.status === "filled" || order.status === "canceled" || order.status === "rejected") {
            this.orders.delete(msg.id)
        }
    }
}

export class Order {
    /**
     * Order's identification number.
     */
    public id: number | undefined

    /**
     * Order status.
     */
    public status: string | undefined

    /**
     * Instrument type.
     */
    public instrumentType: string | undefined

    /**
     * Kind of order.
     */
    public kind: string | undefined

    /**
     * Order position ID.
     */
    public positionId: string | undefined

    /**
     * User ID.
     */
    public userId: number | undefined

    /**
     * User's balance ID.
     */
    public userBalanceId: number | undefined

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private wsApiClient: WsApiClient

    constructor(wsApiClient: WsApiClient) {
        this.wsApiClient = wsApiClient
    }

    /**
     * Synchronises order from DTO.
     * @param msg - Order data transfer object.
     * @private
     */
    syncFromResponse(msg: PortfolioOrdersV2Order): void {
        this.id = msg.id
        this.status = msg.status
        this.positionId = msg.positionId
        this.instrumentType = msg.instrumentType
        this.kind = msg.kind
        this.userId = msg.userId
        this.userBalanceId = msg.userBalanceId
    }

    /**
     * Synchronises order from DTO.
     * @param msg - Order data transfer object.
     * @private
     */
    syncFromEvent(msg: PortfolioOrderChangedV2): void {
        this.id = msg.id
        this.status = msg.status
        this.positionId = msg.positionId
        this.instrumentType = msg.instrumentType
        this.kind = msg.kind
        this.userId = msg.userId
        this.userBalanceId = msg.userBalanceId
    }

    public async cancel(): Promise<void> {
        if (!this.id) {
            throw new Error('Order id is not set')
        }

        switch (this.instrumentType) {
            case "marginal-cfd":
                await this.wsApiClient.doRequest<Result>(new CallMarginCancelPendingOrderV1("cfd", this.id))
                break
            case "marginal-crypto":
                await this.wsApiClient.doRequest<Result>(new CallMarginCancelPendingOrderV1("crypto", this.id))
                break
            case "marginal-forex":
                await this.wsApiClient.doRequest<Result>(new CallMarginCancelPendingOrderV1("forex", this.id))
                break
            default:
                throw new Error(`Unsupported instrument type '${this.instrumentType}'`)
        }
    }
}

/**
 * Callback for handle position's update.
 */
export type CallbackForOrderUpdate = (order: Order) => void

class PositionsHistory {
    /**
     * Positions history.
     * @private
     */
    private readonly positions: Position[]

    /**
     * User ID.
     * @private
     */
    private readonly userId: number

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Start time for positions history.
     * @private
     */
    private startTime: number | undefined

    /**
     * Limit of positions per page.
     * @private
     */
    private readonly limit: number = 30

    /**
     * Offset for positions history.
     * @private
     */
    private offset: number = 0

    /**
     * Flag for previous page.
     * @private
     */
    private prevPage: boolean = true

    constructor(wsApiClient: WsApiClient, userId: number, positions: Position[]) {
        this.wsApiClient = wsApiClient
        this.userId = userId
        this.positions = positions
    }

    /**
     * Fetches previous page of positions history.
     */
    public async fetchPrevPage() {
        if (!this.startTime) {
            this.startTime = Math.trunc(this.wsApiClient.currentTime.unixMilliTime / 1000)
        }

        const positionsPage = await this.wsApiClient.doRequest<PortfolioPositionsHistoryV2>(
            new CallPortfolioGetHistoryPositionsV2(
                {
                    userId: this.userId,
                    limit: this.limit,
                    offset: this.offset,
                    end: this.startTime,
                    instrumentTypes: getAllPositionInstrumentTypes(),
                }
            )
        )

        for (const index in positionsPage.positions) {
            const position = new Position(this.wsApiClient)
            position.syncFromHistoryResponse(positionsPage.positions[index])
            this.positions.push(position)
        }

        if (positionsPage.positions.length < positionsPage.limit) {
            this.prevPage = false
        }

        this.offset += this.limit
    }

    public async getPositionHistory(externalId: number): Promise<Position | undefined> {
        const positionsPage = await this.wsApiClient.doRequest<PortfolioPositionsHistoryV2>(
            new CallPortfolioGetHistoryPositionsV2(
                {
                    instrumentTypes: getAllPositionInstrumentTypes(),
                    externalId: externalId,
                }
            )
        )

        if (positionsPage.positions.length === 0) {
            return undefined
        }

        const position = new Position(this.wsApiClient)
        position.syncFromHistoryResponse(positionsPage.positions[0])
        this.positions.push(position)

        return position
    }

    /**
     * Checks if previous page exists.
     */
    public hasPrevPage(): boolean {
        return this.prevPage
    }

    /**
     * Returns list of loaded pages of positions history.
     *
     * Note: call after {@link fetchPrevPage} method.
     */
    public getPositions(): Position[] {
        const positions = [];
        for (let i = 0; i < this.positions.length; i += 1) {
            positions[i] = this.positions[i];
        }

        return positions
    }
}

/**
 * Callback for handle position's update.
 */
export type CallbackForPositionUpdate = (position: Position) => void

/**
 * Position refreshable class.
 */
export class Position {
    /**
     * Position's identification number ( position external ID ).
     */
    public externalId: number | undefined

    /**
     * Position's internal ID. ( Positions across different instrument types can have the same internal_id )
     */
    public internalId: string | undefined

    /**
     * Position's active ID.
     */
    public activeId: number | undefined

    /**
     * Position's balance ID.
     */
    public balanceId: number | undefined

    /**
     * Amount of profit by the position.
     */
    public closeProfit: number | undefined

    /**
     * Quote price at which the position was closed.
     */
    public closeQuote: number | undefined

    /**
     * Position's close reason.
     */
    public closeReason: string | undefined

    /**
     * Current quote price.
     */
    public currentQuote: number | undefined

    /**
     * The time at which the position was closed.
     */
    public closeTime: Date | undefined

    /**
     * Expected profit for the position.
     */
    public expectedProfit: number | undefined

    /**
     * Type of trading instrument.
     */
    public instrumentType: string | undefined

    /**
     * The amount of the initial investment.
     */
    public invest: number | undefined

    /**
     * Quote price at which the position was opened.
     */
    public openQuote: number | undefined

    /**
     * The time at which the position was opened.
     */
    public openTime: Date | undefined

    /**
     * Expected PnL for the position.
     */
    public pnl: number | undefined


    /**
     * Expected PnL Net for the position.
     */
    public pnlNet: number | undefined

    /**
     * PnL with which the position was closed.
     */
    public pnlRealized: number | undefined

    /**
     * Quote time at which the position was opened.
     */
    public quoteTimestamp: Date | undefined

    /**
     * Current quote time.
     */
    public currentQuoteTimestamp: Date | undefined

    /**
     * Position's status.
     */
    public status: string | undefined

    /**
     * Position's user ID.
     */
    public userId: number | undefined

    /**
     * Realized profit from selling the position at this moment.
     */
    public sellProfit: number | undefined

    /**
     * List of order IDs.
     */
    public orderIds: number[] = []

    /**
     * Active information.
     */
    public active: Active | undefined

    /**
     * Expiration time for the position.
     */
    public expirationTime: Date | undefined

    /**
     * Direction of the position.
     */
    public direction: string | undefined

    /**
     * Version of position. Used for filter old versions of position's state.
     * @private
     */
    private version: number | undefined

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private wsApiClient: WsApiClient

    constructor(wsApiClient: WsApiClient) {
        this.wsApiClient = wsApiClient
    }

    /**
     * Synchronises position from DTO.
     * @param msg - Position data transfer object.
     * @private
     */
    syncFromResponse(msg: PortfolioPositionsV4Position): void {
        this.externalId = msg.externalId
        this.internalId = msg.internalId
        this.activeId = msg.activeId
        this.balanceId = msg.userBalanceId
        this.expectedProfit = msg.expectedProfit
        this.instrumentType = msg.instrumentType
        this.invest = msg.invest
        this.openQuote = msg.openQuote
        this.openTime = new Date(msg.openTime)
        this.pnl = msg.pnl
        this.quoteTimestamp = msg.quoteTimestamp !== undefined ? new Date(msg.quoteTimestamp) : undefined
        this.status = msg.status
        this.userId = msg.userId
        this.orderIds = msg.orderIds
        this.direction = msg.direction
        this.expirationTime = msg.expirationTime !== undefined ? new Date(msg.expirationTime) : undefined
    }

    /**
     * Synchronises position from DTO.
     * @param msg - Position data transfer object.
     * @private
     */
    syncFromHistoryResponse(msg: PortfolioPositionsHistoryV2Position): void {
        this.externalId = msg.externalId
        this.internalId = msg.internalId
        this.activeId = msg.activeId
        this.balanceId = msg.userBalanceId
        this.instrumentType = msg.instrumentType
        this.invest = msg.invest
        this.openQuote = msg.openQuote
        this.openTime = new Date(msg.openTime)
        this.closeProfit = msg.closeProfit
        this.closeQuote = msg.closeQuote
        this.closeReason = msg.closeReason
        this.closeTime = msg.closeTime !== undefined ? new Date(msg.closeTime) : undefined
        this.pnl = msg.pnl
        this.pnlRealized = msg.pnlRealized
        this.pnlNet = msg.pnlNet
        this.status = msg.status
        this.userId = msg.userId
        this.orderIds = msg.orderIds
        this.direction = msg.direction
    }

    /**
     * Synchronises position from DTO.
     * @param msg - Position data transfer object.
     * @private
     */
    syncFromEvent(msg: PortfolioPositionChangedV3): void {
        if (this.version !== undefined && msg.version !== undefined && this.version >= msg.version) {
            return
        }
        this.internalId = msg.internalId
        this.activeId = msg.activeId
        this.balanceId = msg.userBalanceId
        this.closeProfit = msg.closeProfit
        this.closeQuote = msg.closeQuote
        this.closeReason = msg.closeReason
        this.closeTime = msg.closeTime !== undefined ? new Date(msg.closeTime) : undefined
        this.expectedProfit = msg.expectedProfit
        this.version = msg.version
        this.instrumentType = msg.instrumentType
        this.invest = msg.invest
        this.openQuote = msg.openQuote
        this.openTime = new Date(msg.openTime)
        this.pnl = msg.pnl
        this.pnlRealized = msg.pnlRealized
        this.quoteTimestamp = msg.quoteTimestamp !== undefined ? new Date(msg.quoteTimestamp) : undefined
        this.status = msg.status
        this.userId = msg.userId
        this.orderIds = msg.orderIds
        this.direction = msg.direction
        this.expirationTime = msg.expirationTime !== undefined ? new Date(msg.expirationTime) : undefined
    }

    /**
     * Synchronises position from DTO.
     * @param msg - Position state data transfer object.
     * @private
     */
    syncFromStateEvent(msg: PortfolioPositionsStateV1Position): void {
        this.sellProfit = msg.sellProfit
        this.currentQuote = msg.currentPrice
        this.currentQuoteTimestamp = msg.quoteTimestamp !== undefined ? new Date(msg.quoteTimestamp) : undefined
        this.pnl = msg.pnl
        this.pnlNet = msg.pnlNet
        this.expectedProfit = msg.expectedProfit
    }

    public async sell(): Promise<void> {
        let promise: Promise<Result>
        switch (this.instrumentType) {
            case InstrumentType.TurboOption:
            case InstrumentType.BinaryOption:
                promise = this.wsApiClient.doRequest(new CallBinaryOptionsSellOptionsV3([this.externalId!]))
                break
            case InstrumentType.DigitalOption:
                promise = this.wsApiClient.doRequest(new CallDigitalOptionsClosePositionV1(this.externalId!))
                break
            case InstrumentType.BlitzOption:
                throw new Error("Blitz options are not supported")
            case InstrumentType.MarginCfd:
                promise = this.wsApiClient.doRequest(new CallMarginClosePositionV1("cfd", this.externalId!))
                break
            case InstrumentType.MarginCrypto:
                promise = this.wsApiClient.doRequest(new CallMarginClosePositionV1("crypto", this.externalId!))
                break
            case InstrumentType.MarginForex:
                promise = this.wsApiClient.doRequest(new CallMarginClosePositionV1("forex", this.externalId!))
                break
            default:
                throw new Error(`Unknown instrument type ${this.instrumentType}`)
        }

        const result = await promise
        if (!result.success) {
            throw new Error(result.reason)
        }
    }
}

/**
 * Don't use this class directly from your code. Use {@link ClientSdk.blitzOptions} static method instead.
 *
 * Blitz options facade class.
 */
export class BlitzOptions {
    /**
     * Actives current state.
     * @private
     */
    private actives: Map<number, BlitzOptionsActive> = new Map<number, BlitzOptionsActive>()

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Keeps actives (schedules and trading group commissions) in sync with the current WebSocket session.
     * @private
     */
    private sync: OptionsActivesSync | undefined

    /**
     * Creates class instance.
     * @param wsApiClient - Instance of WebSocket API client.
     * @internal
     * @private
     */
    private constructor(wsApiClient: WsApiClient) {
        this.wsApiClient = wsApiClient
    }

    /**
     * Requests information about blitz options actives, runs timer for periodical actives list update, puts the information to instance of class BlitzOptions and returns it.
     * @param wsApiClient - Instance of WebSocket API client.
     */
    public static async create(wsApiClient: WsApiClient): Promise<BlitzOptions> {
        const blitzOptions = new BlitzOptions(wsApiClient)

        blitzOptions.sync = new OptionsActivesSync(
            wsApiClient,
            'blitz-option',
            (data: InitializationDataV3) => blitzOptions.updateActives(data.blitzActives),
            (activeId: number, commission: number) => blitzOptions.actives.get(activeId)?.updateProfitCommission(commission),
        )
        await blitzOptions.sync.start()

        return blitzOptions
    }

    /**
     * Returns list of blitz options actives.
     */
    public getActives(): BlitzOptionsActive[] {
        const list = []
        for (const [index] of this.actives) {
            list.push(this.actives.get(index)!)
        }
        return list
    }

    /**
     * Returns refreshable instance of class BlitzOptionsActive by specified active ID. If active doesn't exist then error will be thrown.
     * @param activeId - Active identification number.
     */
    public getActive(activeId: number): BlitzOptionsActive {
        if (!this.actives.has(activeId)) {
            throw new Error(`active with id '${activeId}' is not found`)
        }

        return this.actives.get(activeId)!
    }

    /**
     * Makes request for buy blitz option.
     * @param active - The asset for which the option is purchased.
     * @param direction - Direction of price change.
     * @param expirationSize - How many seconds after buying an option should the option expire. A list of available expiration sizes can be found {@link BlitzOptionsActive.expirationTimes}.
     * @param price - The amount of the initial investment.
     * @param balance - The balance from which the initial investment will be written off and upon successful closing of the position, profit will be credited to this balance.
     */
    public async buy(
        active: BlitzOptionsActive,
        direction: BlitzOptionsDirection,
        expirationSize: number,
        price: number,
        balance: Balance
    ): Promise<BlitzOptionsOption> {
        await this.sync?.waitUntilFresh()
        const request = new CallBinaryOptionsOpenBlitzOptionV2(
            active.id,
            direction,
            expirationSize,
            price,
            balance.id,
            active.profitPercent(),
        )
        const response = await this.openOption(request, active.id)
        return new BlitzOptionsOption(response)
    }

    /**
     * Sends an open-option request. When the broker rejects it because the commission changed (status 4117),
     * stores the commission the broker reported, re-reads all commissions and rethrows the error.
     * The order is never resent.
     * @private
     */
    private async openOption(request: Request<BinaryOptionsOptionV1>, activeId: number): Promise<BinaryOptionsOptionV1> {
        try {
            return await this.wsApiClient.doRequest<BinaryOptionsOptionV1>(request)
        } catch (e) {
            if (e instanceof InvalidProfitPercentError) {
                if (e.actualCommission !== undefined) {
                    this.actives.get(activeId)?.updateProfitCommission(e.actualCommission)
                }
                // The whole snapshot is likely stale (e.g. the trading group changed): re-read it.
                this.sync?.onProfitPercentRejected()
            }
            throw e
        }
    }

    /**
     * Update instance from DTO.
     * @param activesMsg - Actives data transfer object.
     * @private
     */
    private updateActives(activesMsg: InitializationDataV3BlitzActive[]): void {
        for (const index in activesMsg) {
            if (this.actives.has(activesMsg[index].id)) {
                this.actives.get(activesMsg[index].id)!.update(activesMsg[index])
            } else {
                this.actives.set(activesMsg[index].id, new BlitzOptionsActive(activesMsg[index]))
            }
            // @todo mark absent actives as deleted.
        }
    }

    /**
     * Closes the instance.
     */
    public close() {
        this.sync?.close()
    }
}

/**
 * Instrument types.
 */
export enum InstrumentType {
    BinaryOption = "binary-option",
    DigitalOption = "digital-option",
    TurboOption = "turbo-option",
    BlitzOption = "blitz-option",
    MarginForex = "marginal-forex",
    MarginCfd = "marginal-cfd",
    MarginCrypto = "marginal-crypto",
}

function getAllPositionInstrumentTypes(): string[] {
    return [
        InstrumentType.DigitalOption,
        InstrumentType.BinaryOption,
        InstrumentType.TurboOption,
        InstrumentType.BlitzOption,
        InstrumentType.MarginCfd,
        InstrumentType.MarginCrypto,
        InstrumentType.MarginForex,
    ]
}

/**
 * Margin Trading TPSL types.
 */
export enum MarginTradingTPSLType {
    Price = "price",
    Pips = "pips",
    Delta = "delta",
    Pnl = "pnl",
}

/**
 * Margin Trading TPSL class.
 */
export class MarginTradingTPSL {
    public readonly type: string
    public readonly value: number

    constructor(type: string, value: number) {
        this.type = type
        this.value = value
    }
}

/**
 * Blitz options direction of price change.
 */
export enum BlitzOptionsDirection {
    /**
     * The decision is that the price will go up.
     */
    Call = 'call',

    /**
     * The decision is that the price will go down.
     */
    Put = 'put',
}

/**
 * Blitz options active refreshable class.
 */
export class BlitzOptionsActive {
    /**
     * Active's identification number.
     */
    public id: number

    /**
     * Active's localization key
     */
    public localizationKey: string

    /**
     * Active's ticker (symbol).
     */
    public ticker: string

    /**
     * Is trading suspended on the active.
     */
    public isSuspended: boolean

    /**
     * Expiration times (sizes) available for the active.
     */
    public expirationTimes: number[]

    /**
     * The commission is taken from 100% of the profit. Therefore, income percent can be calculated using the following formula: `profitIncomePercent=100-profitCommissionPercent`.
     */
    public profitCommissionPercent: number

    /**
     * Active's trading schedule.
     */
    public schedule: BlitzOptionsActiveTradingSession[] = []

    /**
     * Creates class instance from DTO.
     * @param msg - Actives' data transfer object.
     * @internal
     * @private
     */
    public constructor(msg: InitializationDataV3BlitzActive) {
        this.id = msg.id
        this.localizationKey = msg.name
        this.ticker = msg.ticker
        this.isSuspended = msg.isSuspended
        this.expirationTimes = msg.expirationTimes
        this.profitCommissionPercent = msg.profitCommission
        this.schedule = []
        for (const index in msg.schedule) {
            this.schedule.push(new BlitzOptionsActiveTradingSession(msg.schedule[index][0], msg.schedule[index][1]))
        }
    }

    /**
     * Checks whether an option on an active can be purchased at a specified time.
     * @param at - Time for which the check is performed.
     */
    public canBeBoughtAt(at: Date): boolean {
        if (this.isSuspended) {
            return false
        }

        const atUnixTimeMilli = at.getTime()
        return this.schedule.findIndex((session: BlitzOptionsActiveTradingSession): boolean => {
            return session.from.getTime() <= atUnixTimeMilli && session.to.getTime() >= atUnixTimeMilli
        }) >= 0
    }

    /**
     * Returns profit percent for the active.
     */
    public profitPercent(): number {
        return 100 - this.profitCommissionPercent
    }

    /**
     * Updates the instance from DTO.
     * @param msg - Active's data transfer object.
     * @private
     */
    update(msg: InitializationDataV3BlitzActive): void {
        this.ticker = msg.ticker
        this.expirationTimes = msg.expirationTimes
        this.isSuspended = msg.isSuspended
        this.updateProfitCommission(msg.profitCommission)
        this.schedule = []
        for (const index in msg.schedule) {
            this.schedule.push(new BlitzOptionsActiveTradingSession(msg.schedule[index][0], msg.schedule[index][1]))
        }
    }

    /**
     * Updates the commission of the session's trading group.
     * @param commission - Commission percent.
     * @internal
     */
    updateProfitCommission(commission: number): void {
        this.profitCommissionPercent = commission
    }
}

/**
 * Blitz options active trading session class.
 */
export class BlitzOptionsActiveTradingSession {
    /**
     * Start time of trading session.
     */
    public from: Date

    /**
     * End time of trading session.
     */
    public to: Date

    /**
     * Initialises class instance from DTO.
     * @param fromTs - Unix time of session start.
     * @param toTs - Unix time of session end.
     */
    public constructor(fromTs: number, toTs: number) {
        this.from = new Date(fromTs * 1000)
        this.to = new Date(toTs * 1000)
    }
}

/**
 * Blitz options option order class.
 */
export class BlitzOptionsOption {
    /**
     * Option's ID.
     */
    public id: number

    /**
     * Option's active ID.
     */
    public activeId: number

    /**
     * Option's price direction.
     */
    public direction: BlitzOptionsDirection

    /**
     * Option's expiration time.
     */
    public expiredAt: Date

    /**
     * Option's amount of the initial investment.
     */
    public price: number

    /**
     * Option's profit income percent.
     */
    public profitIncomePercent: number

    /**
     * The time when the option was purchased.
     */
    public openedAt: Date

    /**
     * The {@link CurrentQuote.value value} of the quote at which the option was purchased.
     */
    public openQuoteValue: number

    /**
     * Creates class instance from DTO.
     * @param msg - Option's data transfer object.
     * @internal
     * @private
     */
    public constructor(msg: BinaryOptionsOptionV1) {
        this.id = msg.id
        this.activeId = msg.activeId
        this.direction = <BlitzOptionsDirection>msg.direction
        this.price = msg.price
        this.expiredAt = new Date(msg.expired * 1000)
        this.profitIncomePercent = msg.profitIncome
        this.openedAt = new Date(msg.timeRate * 1000)
        this.openQuoteValue = msg.value
    }
}

/**
 * Don't use this class directly from your code. Use {@link ClientSdk.turboOptions} static method instead.
 *
 * Turbo options facade class.
 */
export class TurboOptions {
    /**
     * Actives current state.
     * @private
     */
    private actives: Map<number, TurboOptionsActive> = new Map<number, TurboOptionsActive>()

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Keeps actives (schedules and trading group commissions) in sync with the current WebSocket session.
     * @private
     */
    private sync: OptionsActivesSync | undefined

    /**
     * Creates class instance.
     * @param wsApiClient - Instance of WebSocket API client.
     * @internal
     * @private
     */
    private constructor(wsApiClient: WsApiClient) {
        this.wsApiClient = wsApiClient
    }

    /**
     * Requests information about turbo options actives, runs timer for periodical actives list update, puts the information to instance of class TurboOptions and returns it.
     * @param wsApiClient - Instance of WebSocket API client.
     */
    public static async create(wsApiClient: WsApiClient): Promise<TurboOptions> {
        const turboOptions = new TurboOptions(wsApiClient)

        turboOptions.sync = new OptionsActivesSync(
            wsApiClient,
            'turbo-option',
            (data: InitializationDataV3) => turboOptions.updateActives(data.turboActives),
            (activeId: number, commission: number) => turboOptions.actives.get(activeId)?.updateProfitCommission(commission),
        )
        await turboOptions.sync.start()

        return turboOptions
    }

    /**
     * Returns list of turbo options actives.
     */
    public getActives(): TurboOptionsActive[] {
        const list = []
        for (const [index] of this.actives) {
            list.push(this.actives.get(index)!)
        }
        return list
    }

    /**
     * Returns refreshable instance of class TurboOptionsActive by specified active ID. If active doesn't exist then error will be thrown.
     * @param activeId - Active identification number.
     */
    public getActive(activeId: number): TurboOptionsActive {
        if (!this.actives.has(activeId)) {
            throw new Error(`active with id '${activeId}' is not found`)
        }

        return this.actives.get(activeId)!
    }

    /**
     * Makes request for buy turbo option.
     * @param instrument - The instrument for which the option is purchased.
     * @param direction - Direction of price change.
     * @param price - The amount of the initial investment.
     * @param balance - The balance from which the initial investment will be written off and upon successful closing of the position, profit will be credited to this balance.
     */
    public async buy(
        instrument: TurboOptionsActiveInstrument,
        direction: TurboOptionsDirection,
        price: number,
        balance: Balance
    ): Promise<TurboOptionsOption> {
        await this.sync?.waitUntilFresh()
        const request = new CallBinaryOptionsOpenTurboOptionV2(
            instrument.activeId,
            Math.trunc(instrument.expiredAt.getTime() / 1000),
            direction,
            price,
            balance.id,
            instrument.profitPercent(),
        )
        const response = await this.openOption(request, instrument.activeId)
        return new TurboOptionsOption(response)
    }

    /**
     * Sends an open-option request. When the broker rejects it because the commission changed (status 4117),
     * stores the commission the broker reported, re-reads all commissions and rethrows the error.
     * The order is never resent.
     * @private
     */
    private async openOption(request: Request<BinaryOptionsOptionV1>, activeId: number): Promise<BinaryOptionsOptionV1> {
        try {
            return await this.wsApiClient.doRequest<BinaryOptionsOptionV1>(request)
        } catch (e) {
            if (e instanceof InvalidProfitPercentError) {
                if (e.actualCommission !== undefined) {
                    this.actives.get(activeId)?.updateProfitCommission(e.actualCommission)
                }
                // The whole snapshot is likely stale (e.g. the trading group changed): re-read it.
                this.sync?.onProfitPercentRejected()
            }
            throw e
        }
    }

    /**
     * Updates instance from DTO.
     * @param activesMsg - Actives data transfer object.
     * @private
     */
    private updateActives(activesMsg: InitializationDataV3TurboActive[]): void {
        for (const index in activesMsg) {
            if (this.actives.has(activesMsg[index].id)) {
                this.actives.get(activesMsg[index].id)!.update(activesMsg[index])
            } else {
                this.actives.set(activesMsg[index].id, new TurboOptionsActive(activesMsg[index], this.wsApiClient.currentTime))
            }
            // @todo mark absent actives as deleted.
        }
    }

    /**
     * Closes the instance.
     */
    public close() {
        this.sync?.close()

        this.actives.forEach((active) => {
            active.close()
        })
    }
}

/**
 * Turbo options direction of price change.
 */
export enum TurboOptionsDirection {
    /**
     * The decision is that the price will go up.
     */
    Call = 'call',

    /**
     * The decision is that the price will go down.
     */
    Put = 'put',
}

/**
 * Turbo options active refreshable class.
 */
export class TurboOptionsActive {
    /**
     * Active's identification number.
     */
    public id: number

    /**
     * Active's localization key
     */
    public localizationKey: string

    /**
     * How many seconds before expiration time the ability to buyback options for this active will not be allowed.
     */
    public buybackDeadtime: number

    /**
     * How many seconds before expiration time the ability to purchase options for this active will not be allowed.
     */
    public deadtime: number

    /**
     * Active's ticker (symbol).
     */
    public ticker: string

    /**
     * Is buyback available in the active.
     */
    public isBuyback: boolean

    /**
     * Is trading suspended on the active.
     */
    public isSuspended: boolean

    /**
     * Count of nearest options available for the active.
     */
    public optionCount: number

    /**
     * Expiration times (sizes) available for the active.
     */
    public expirationTimes: number[]

    /**
     * The commission is taken from 100% of the profit. Therefore, income percent can be calculated using the following formula: `profitIncomePercent=100-profitCommissionPercent`.
     */
    public profitCommissionPercent: number

    /**
     * Active's trading schedule.
     */
    public schedule: TurboOptionsActiveTradingSession[] = []

    /**
     * An object with the current time obtained from WebSocket API.
     * @private
     */
    private readonly currentTime: WsApiClientCurrentTime

    /**
     * Instruments facade class instance.
     * @private
     */
    private instrumentsFacade: TurboOptionsActiveInstruments | undefined

    /**
     * Creates instance from DTO.
     * @param msg - Active's data transfer object.
     * @param currentTime - An object with the current time obtained from WebSocket API.
     * @internal
     * @private
     */
    public constructor(msg: InitializationDataV3TurboActive, currentTime: WsApiClientCurrentTime) {
        this.id = msg.id
        this.localizationKey = msg.name
        this.deadtime = msg.deadtime
        this.buybackDeadtime = msg.buybackDeadtime
        this.isBuyback = msg.isBuyback
        this.ticker = msg.ticker
        this.optionCount = msg.optionCount
        this.isSuspended = msg.isSuspended
        this.profitCommissionPercent = msg.profitCommission
        this.expirationTimes = msg.expirationTimes
        this.schedule = []
        for (const index in msg.schedule) {
            this.schedule.push(new TurboOptionsActiveTradingSession(msg.schedule[index][0], msg.schedule[index][1]))
        }
        this.currentTime = currentTime
    }

    /**
     * Returns turbo options active's instruments facade.
     */
    public async instruments(): Promise<TurboOptionsActiveInstruments> {
        if (!this.instrumentsFacade) {
            this.instrumentsFacade = await TurboOptionsActiveInstruments.create(this, this.currentTime)
        }
        return this.instrumentsFacade
    }

    /**
     * Updates the instance from DTO.
     * @param msg - Active's data transfer object.
     * @private
     */
    update(msg: InitializationDataV3TurboActive): void {
        this.deadtime = msg.deadtime
        this.buybackDeadtime = msg.buybackDeadtime
        this.ticker = msg.ticker
        this.isSuspended = msg.isSuspended
        this.isBuyback = msg.isBuyback
        this.updateProfitCommission(msg.profitCommission)
        this.optionCount = msg.optionCount
        this.expirationTimes = msg.expirationTimes
        this.schedule = []
        for (const index in msg.schedule) {
            this.schedule.push(new TurboOptionsActiveTradingSession(msg.schedule[index][0], msg.schedule[index][1]))
        }
    }

    /**
     * Checks whether an option on an active can be purchased at a specified time.
     * @param at - Time for which the check is performed.
     */
    public canBeBoughtAt(at: Date): boolean {
        if (this.isSuspended) {
            return false
        }

        const atUnixTimeMilli = at.getTime()
        return this.schedule.findIndex((session: TurboOptionsActiveTradingSession): boolean => {
            return session.from.getTime() <= atUnixTimeMilli && session.to.getTime() >= atUnixTimeMilli
        }) >= 0
    }

    /**
     * Updates the commission of the session's trading group, including already generated instruments.
     * @param commission - Commission percent.
     * @internal
     */
    updateProfitCommission(commission: number): void {
        this.profitCommissionPercent = commission
        this.instrumentsFacade?.updateProfitCommission(commission)
    }

    /**
     * Closes the instance.
     */
    public close() {
        if (this.instrumentsFacade) {
            this.instrumentsFacade.close()
        }
    }
}

/**
 * Turbo options active trading session class.
 */
export class TurboOptionsActiveTradingSession {
    /**
     * Start time of trading session.
     */
    public from: Date

    /**
     * End time of trading session.
     */
    public to: Date

    /**
     * Initialises class instance from DTO.
     * @param fromTs - Unix time of session start.
     * @param toTs - Unix time of session end.
     */
    public constructor(fromTs: number, toTs: number) {
        this.from = new Date(fromTs * 1000)
        this.to = new Date(toTs * 1000)
    }
}

/**
 * Turbo options active's instruments facade class. Periodically generates active's instruments based on active's settings.
 */
export class TurboOptionsActiveInstruments {
    /**
     * Instruments current state.
     * @private
     */
    private instruments: Map<string, TurboOptionsActiveInstrument> = new Map<string, TurboOptionsActiveInstrument>()

    /**
     * Timer for periodical actives list update.
     * @private
     */
    private intervalId: NodeJS.Timeout | undefined

    /**
     * Creates class instance.
     * @param active - Active.
     * @param currentTime - An object with the current time obtained from WebSocket API.
     * @internal
     * @private
     */
    private constructor(
        private active: TurboOptionsActive,
        private readonly currentTime: WsApiClientCurrentTime,
    ) {
    }

    /**
     * Runs timer for periodical active's instruments list generation, creates instance of this class and returns it.
     * @param active - The active for which instruments are generated.
     * @param currentTime - An object with the current time obtained from WebSocket API.
     */
    public static async create(active: TurboOptionsActive, currentTime: WsApiClientCurrentTime): Promise<TurboOptionsActiveInstruments> {
        const instrumentsFacade = new TurboOptionsActiveInstruments(
            active,
            currentTime,
        )

        instrumentsFacade.generateInstruments()

        instrumentsFacade.intervalId = setInterval((): void => {
            instrumentsFacade.generateInstruments()
        }, 30000)

        return instrumentsFacade
    }

    /**
     * Returns list of instruments available for buy at specified time.
     * @param at - Time for which the check is performed.
     */
    public getAvailableForBuyAt(at: Date): TurboOptionsActiveInstrument[] {
        const list = []
        for (const [index] of this.instruments) {
            if (this.instruments.get(index)!.isAvailableForBuyAt(at)) {
                list.push(this.instruments.get(index)!)
            }
        }
        return list
    }

    /**
     * Generates instruments.
     * @private
     */
    private generateInstruments(): void {
        if (!this.active.canBeBoughtAt(new Date(this.currentTime.unixMilliTime))) {
            return
        }

        const generatedInstrumentsKeys = []
        const nowUnixTime = Math.trunc(this.currentTime.unixMilliTime / 1000)

        for (const index in this.active.expirationTimes) {
            const expirationSize = this.active.expirationTimes[index]
            let instrumentExpirationUnixTime = nowUnixTime + expirationSize - nowUnixTime % expirationSize
            for (let i = 0; i < this.active.optionCount; i++) {
                const key = `${this.active.id},${expirationSize},${instrumentExpirationUnixTime}`
                generatedInstrumentsKeys.push(key)
                if (!this.instruments.has(key)) {
                    this.instruments.set(key,
                        new TurboOptionsActiveInstrument(
                            this.active.id,
                            expirationSize,
                            new Date(instrumentExpirationUnixTime * 1000),
                            this.active.deadtime,
                            this.active.profitCommissionPercent,
                        )
                    )
                } else {
                    this.instruments.get(key)!.update(this.active.deadtime, this.active.profitCommissionPercent)
                }
                instrumentExpirationUnixTime += expirationSize
            }
        }

        for (const [index] of this.instruments) {
            if (!generatedInstrumentsKeys.includes(index)) {
                this.instruments.delete(index)
            }
        }
    }

    /**
     * Applies a new commission to all generated instruments.
     * @param commission - Commission percent.
     * @internal
     */
    updateProfitCommission(commission: number): void {
        for (const instrument of this.instruments.values()) {
            instrument.profitCommissionPercent = commission
        }
    }

    /**
     * Closes the instance.
     */
    public close() {
        if (this.intervalId) {
            clearInterval(this.intervalId)
        }
    }
}

/**
 * Turbo options active's instrument refreshable class.
 */
export class TurboOptionsActiveInstrument {
    /**
     * Creates instance of the class.
     * @param activeId - Instrument's active ID.
     * @param expirationSize - Instrument's expiration size.
     * @param expiredAt - The time when the instrument will be expired.
     * @param deadtime - How many seconds before expiration time the ability to purchase options for this instrument will not be allowed.
     * @param profitCommissionPercent - The commission is taken from 100% of the profit. Therefore, income percent can be calculated using the following formula: `profitIncomePercent=100-profitCommissionPercent`.
     * @internal
     * @private
     */
    public constructor(
        public readonly activeId: number,
        public readonly expirationSize: number,
        public readonly expiredAt: Date,
        public deadtime: number,
        public profitCommissionPercent: number,
    ) {
    }

    /**
     * Checks availability for buy option at specified time.
     * @param at - Time for which the check is performed.
     */
    public isAvailableForBuyAt(at: Date): boolean {
        return this.purchaseEndTime().getTime() > at.getTime()
    }

    /**
     * Returns the time until which it is possible to open trades that will fall into the current expiration.
     * @returns {Date}
     */
    public purchaseEndTime(): Date {
        return new Date(this.expiredAt.getTime() - this.deadtime * 1000);
    }

    /**
     * Returns the remaining duration in milliseconds for which it is possible to purchase options.
     * @param {Date} currentTime - The current time.
     * @returns {number} - The remaining duration in milliseconds.
     */
    public durationRemainingForPurchase(currentTime: Date): number {
        return this.purchaseEndTime().getTime() - currentTime.getTime();
    }

    /**
     * Returns profit percent.
     */
    public profitPercent(): number {
        return 100 - this.profitCommissionPercent
    }

    /**
     * Updates the instance from DTO.
     * @param deadtime - How many seconds before expiration time the ability to purchase options for this instrument will not be allowed.
     * @private
     */
    update(deadtime: number, profitCommissionPercent?: number): void {
        this.deadtime = deadtime
        if (profitCommissionPercent !== undefined) {
            this.profitCommissionPercent = profitCommissionPercent
        }
    }
}

/**
 * Turbo options option order class.
 */
export class TurboOptionsOption {
    /**
     * Option's ID.
     */
    public id: number

    /**
     * Option's active ID.
     */
    public activeId: number

    /**
     * Option's price direction.
     */
    public direction: TurboOptionsDirection

    /**
     * Option's expiration time.
     */
    public expiredAt: Date

    /**
     * Option's amount of the initial investment.
     */
    public price: number

    /**
     * Option's profit income percent.
     */
    public profitIncomePercent: number

    /**
     * The time when the option was purchased.
     */
    public openedAt: Date

    /**
     * The {@link CurrentQuote.value value} of the quote at which the option was purchased.
     */
    public openQuoteValue: number

    /**
     * Create instance from DTO.
     * @param msg - Option's data transfer object.
     * @internal
     * @private
     */
    public constructor(msg: BinaryOptionsOptionV1) {
        this.id = msg.id
        this.activeId = msg.activeId
        this.direction = <TurboOptionsDirection>msg.direction
        this.price = msg.price
        this.profitIncomePercent = msg.profitIncome
        this.expiredAt = new Date(msg.expired * 1000)
        this.openedAt = new Date(msg.timeRate * 1000)
        this.openQuoteValue = msg.value
    }
}

/**
 * Don't use this class directly from your code. Use {@link ClientSdk.binaryOptions} static method instead.
 *
 * Binary options facade class.
 */
export class BinaryOptions {
    /**
     * Actives current state.
     * @private
     */
    private actives: Map<number, BinaryOptionsActive> = new Map<number, BinaryOptionsActive>()

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Keeps actives (schedules and trading group commissions) in sync with the current WebSocket session.
     * @private
     */
    private sync: OptionsActivesSync | undefined

    /**
     * Creates class instance.
     * @param wsApiClient - Instance of WebSocket API client.
     * @internal
     * @private
     */
    private constructor(wsApiClient: WsApiClient) {
        this.wsApiClient = wsApiClient
    }

    /**
     * Requests information about binary options actives, runs timer for periodical actives list update, puts the information to instance of class BinaryOptions and returns it.
     * @param wsApiClient - Instance of WebSocket API client.
     */
    public static async create(wsApiClient: WsApiClient): Promise<BinaryOptions> {
        const binaryOptions = new BinaryOptions(wsApiClient)

        binaryOptions.sync = new OptionsActivesSync(
            wsApiClient,
            'binary-option',
            (data: InitializationDataV3) => binaryOptions.updateActives(data.binaryActives),
            (activeId: number, commission: number) => binaryOptions.actives.get(activeId)?.updateProfitCommission(commission),
        )
        await binaryOptions.sync.start()

        return binaryOptions
    }

    /**
     * Returns list of binary options actives.
     */
    public getActives(): BinaryOptionsActive[] {
        const list = []
        for (const [index] of this.actives) {
            list.push(this.actives.get(index)!)
        }
        return list
    }

    /**
     * Returns refreshable instance of class BinaryOptionsActive by specified active ID. If active doesn't exist then error will be thrown.
     * @param activeId - Active identification number.
     */
    public getActive(activeId: number): BinaryOptionsActive {
        if (!this.actives.has(activeId)) {
            throw new Error(`active with id '${activeId}' is not found`)
        }

        return this.actives.get(activeId)!
    }

    /**
     * Makes request for buy binary option.
     * @param instrument - The instrument for which the option is purchased.
     * @param direction - Direction of price change.
     * @param price - The amount of the initial investment.
     * @param balance - The balance from which the initial investment will be written off and upon successful closing of the position, profit will be credited to this balance.
     */
    public async buy(
        instrument: BinaryOptionsActiveInstrument,
        direction: BinaryOptionsDirection,
        price: number,
        balance: Balance
    ): Promise<BinaryOptionsOption> {
        await this.sync?.waitUntilFresh()
        const request = new CallBinaryOptionsOpenBinaryOptionV2(
            instrument.activeId,
            Math.trunc(instrument.expiredAt.getTime() / 1000),
            direction,
            price,
            balance.id,
            instrument.profitPercent(),
        )
        const response = await this.openOption(request, instrument.activeId)
        return new BinaryOptionsOption(response)
    }

    /**
     * Sends an open-option request. When the broker rejects it because the commission changed (status 4117),
     * stores the commission the broker reported, re-reads all commissions and rethrows the error.
     * The order is never resent.
     * @private
     */
    private async openOption(request: Request<BinaryOptionsOptionV1>, activeId: number): Promise<BinaryOptionsOptionV1> {
        try {
            return await this.wsApiClient.doRequest<BinaryOptionsOptionV1>(request)
        } catch (e) {
            if (e instanceof InvalidProfitPercentError) {
                if (e.actualCommission !== undefined) {
                    this.actives.get(activeId)?.updateProfitCommission(e.actualCommission)
                }
                // The whole snapshot is likely stale (e.g. the trading group changed): re-read it.
                this.sync?.onProfitPercentRejected()
            }
            throw e
        }
    }

    /**
     * Updates actives from DTO.
     * @param activesMsg - Actives data transfer object.
     * @private
     */
    private updateActives(activesMsg: InitializationDataV3BinaryActive[]): void {
        for (const index in activesMsg) {
            if (this.actives.has(activesMsg[index].id)) {
                this.actives.get(activesMsg[index].id)!.update(activesMsg[index])
            } else {
                this.actives.set(activesMsg[index].id, new BinaryOptionsActive(activesMsg[index], this.wsApiClient.currentTime))
            }
            // @todo mark absent actives as deleted.
        }
    }

    /**
     * Closes the instance.
     */
    public close() {
        this.sync?.close()

        this.actives.forEach((active) => {
            active.close()
        })
    }
}

/**
 * Binary options direction of price change.
 */
export enum BinaryOptionsDirection {
    /**
     * The decision is that the price will go up.
     */
    Call = 'call',

    /**
     * The decision is that the price will go down.
     */
    Put = 'put',
}

/**
 * Binary options active refreshable class.
 */
export class BinaryOptionsActive {
    /**
     * Active's identification number.
     */
    public id: number

    /**
     * Active's localization key
     */
    public localizationKey: string

    /**
     * How many seconds before expiration time the ability to buyback options for this active will not be allowed.
     */
    public buybackDeadtime: number

    /**
     * How many seconds before expiration time the ability to purchase options for this active will not be allowed.
     */
    public deadtime: number

    /**
     * Active's ticker (symbol).
     */
    public ticker: string

    /**
     * Is buyback available in the active.
     */
    public isBuyback: boolean

    /**
     * Is trading suspended on the active.
     */
    public isSuspended: boolean

    /**
     * Count of nearest options available for the active.
     */
    public optionCount: number

    /**
     * List of special instruments available for the active.
     */
    public optionSpecial: BinaryOptionsActiveSpecialInstrument[] = []

    /**
     * Expiration times (sizes) available for the active.
     */
    public expirationTimes: number[]

    /**
     * The commission is taken from 100% of the profit. Therefore, income percent can be calculated using the following formula: `profitIncomePercent=100-profitCommissionPercent`.
     */
    public profitCommissionPercent: number

    /**
     * Active's trading schedule.
     */
    public schedule: BinaryOptionsActiveTradingSession[] = []

    /**
     * An object with the current time obtained from WebSocket API.
     * @private
     */
    private readonly currentTime: WsApiClientCurrentTime

    /**
     * Instruments facade class instance.
     * @private
     */
    private instrumentsFacade: BinaryOptionsActiveInstruments | undefined

    /**
     * Creates instance from DTO.
     * @param msg - Active's data transfer object.
     * @param currentTime - An object with the current time obtained from WebSocket API.
     * @internal
     * @private
     */
    public constructor(msg: InitializationDataV3BinaryActive, currentTime: WsApiClientCurrentTime) {
        this.id = msg.id
        this.localizationKey = msg.name
        this.deadtime = msg.deadtime
        this.ticker = msg.ticker
        this.isBuyback = msg.isBuyback
        this.isSuspended = msg.isSuspended
        this.buybackDeadtime = msg.buybackDeadtime
        this.optionCount = msg.optionCount
        this.expirationTimes = msg.expirationTimes
        this.profitCommissionPercent = msg.profitCommission

        this.schedule = []
        for (const index in msg.schedule) {
            this.schedule.push(new BinaryOptionsActiveTradingSession(msg.schedule[index][0], msg.schedule[index][1]))
        }

        for (const index in msg.optionSpecial) {
            this.optionSpecial.push(new BinaryOptionsActiveSpecialInstrument(msg.optionSpecial[index]))
        }

        this.currentTime = currentTime
    }

    /**
     * Returns binary options active's instruments facade.
     */
    public async instruments(): Promise<BinaryOptionsActiveInstruments> {
        if (!this.instrumentsFacade) {
            this.instrumentsFacade = await BinaryOptionsActiveInstruments.create(this, this.currentTime)
        }
        return this.instrumentsFacade
    }

    /**
     * Updates the instance from DTO.
     * @param msg - Active's data transfer object.
     * @private
     */
    update(msg: InitializationDataV3BinaryActive): void {
        this.buybackDeadtime = msg.buybackDeadtime
        this.deadtime = msg.deadtime
        this.ticker = msg.ticker
        this.isBuyback = msg.isBuyback
        this.isSuspended = msg.isSuspended
        this.expirationTimes = msg.expirationTimes
        this.optionCount = msg.optionCount
        this.updateProfitCommission(msg.profitCommission)

        this.schedule = []
        for (const index in msg.schedule) {
            this.schedule.push(new BinaryOptionsActiveTradingSession(msg.schedule[index][0], msg.schedule[index][1]))
        }

        this.optionSpecial = []
        for (const index in msg.optionSpecial) {
            this.optionSpecial.push(new BinaryOptionsActiveSpecialInstrument(msg.optionSpecial[index]))
        }
    }

    /**
     * Checks whether an option on an active can be purchased at a specified time.
     * @param at - Time for which the check is performed.
     */
    public canBeBoughtAt(at: Date): boolean {
        if (this.isSuspended) {
            return false
        }

        const atUnixTimeMilli = at.getTime()
        return this.schedule.findIndex((session: BinaryOptionsActiveTradingSession): boolean => {
            return session.from.getTime() <= atUnixTimeMilli && session.to.getTime() >= atUnixTimeMilli
        }) >= 0
    }

    /**
     * Updates the commission of the session's trading group, including already generated instruments.
     * @param commission - Commission percent.
     * @internal
     */
    updateProfitCommission(commission: number): void {
        this.profitCommissionPercent = commission
        this.instrumentsFacade?.updateProfitCommission(commission)
    }

    /**
     * Closes the instance.
     */
    public close() {
        if (this.instrumentsFacade) {
            this.instrumentsFacade.close()
        }
    }
}

/**
 * Binary options active trading session class.
 */
export class BinaryOptionsActiveTradingSession {
    /**
     * Start time of trading session.
     */
    public from: Date

    /**
     * End time of trading session.
     */
    public to: Date

    /**
     * Initialises class instance from DTO.
     * @param fromTs - Unix time of session start.
     * @param toTs - Unix time of session end.
     */
    public constructor(fromTs: number, toTs: number) {
        this.from = new Date(fromTs * 1000)
        this.to = new Date(toTs * 1000)
    }
}

/**
 * Binary options active's instruments facade class. Periodically generates active's instruments based on active's settings.
 */
export class BinaryOptionsActiveInstruments {
    /**
     * Instruments current state.
     * @private
     */
    private instruments: Map<string, BinaryOptionsActiveInstrument> = new Map<string, BinaryOptionsActiveInstrument>()

    /**
     * Timer for periodical actives list update.
     * @private
     */
    private intervalId: NodeJS.Timeout | undefined

    /**
     * Creates class instance.
     * @param active - Active.
     * @param currentTime - An object with the current time obtained from WebSocket API.
     * @internal
     * @private
     */
    private constructor(
        private active: BinaryOptionsActive,
        private readonly currentTime: WsApiClientCurrentTime,
    ) {
    }

    /**
     * Runs timer for periodical active's instruments list generation, creates instance of this class and returns it.
     * @param active - The active for which instruments are generated.
     * @param currentTime - An object with the current time obtained from WebSocket API.
     */
    public static async create(active: BinaryOptionsActive, currentTime: WsApiClientCurrentTime): Promise<BinaryOptionsActiveInstruments> {
        const instrumentsFacade = new BinaryOptionsActiveInstruments(
            active,
            currentTime,
        )

        instrumentsFacade.generateInstruments()

        return instrumentsFacade
    }

    /**
     * Returns list of instruments available for buy at specified time.
     * @param at - Time for which the check is performed.
     */
    public getAvailableForBuyAt(at: Date): BinaryOptionsActiveInstrument[] {
        const list = []
        for (const [index] of this.instruments) {
            if (this.instruments.get(index)!.isAvailableForBuyAt(at)) {
                list.push(this.instruments.get(index)!)
            }
        }
        return list
    }

    private scheduleNextGeneration(): void {
        let nextGenerationTime: number | null = null;
        const now = this.currentTime.unixMilliTime

        for (const instrument of this.instruments.values()) {
            const triggerTime = instrument.expiredAt.getTime() - instrument.deadtime * 1000;
            if (triggerTime > now && (nextGenerationTime === null || triggerTime < nextGenerationTime)) {
                nextGenerationTime = triggerTime;
            }
        }

        if (nextGenerationTime !== null) {
            const delay = nextGenerationTime - now;
            this.intervalId = setTimeout(() => this.generateInstruments(), delay);
        } else {
            this.intervalId = setTimeout(() => this.generateInstruments(), 30000);
        }
    }

    /**
     * Generates instruments.
     * @private
     */
    private generateInstruments(): void {
        if (!this.active.canBeBoughtAt(new Date(this.currentTime.unixMilliTime))) {
            this.intervalId = setTimeout(() => this.generateInstruments(), 30000);

            return
        }

        const generatedInstrumentsKeys = []
        const nowUnixTime = Math.trunc(this.currentTime.unixMilliTime / 1000)

        for (const index in this.active.expirationTimes) {
            const expirationSize = this.active.expirationTimes[index]
            let instrumentExpirationUnixTime = nowUnixTime + expirationSize - nowUnixTime % expirationSize
            if (instrumentExpirationUnixTime - this.active.deadtime < nowUnixTime) {
                instrumentExpirationUnixTime += expirationSize
            }

            for (let i = 0; i < this.active.optionCount; i++) {
                const key = `${this.active.id},${expirationSize},${instrumentExpirationUnixTime}`
                generatedInstrumentsKeys.push(key)
                if (!this.instruments.has(key)) {
                    this.instruments.set(key,
                        new BinaryOptionsActiveInstrument(
                            this.active.id,
                            expirationSize,
                            new Date(instrumentExpirationUnixTime * 1000),
                            this.active.deadtime,
                            this.active.profitCommissionPercent,
                        )
                    )
                }
                this.instruments.get(key)!.update(this.active.deadtime, this.active.profitCommissionPercent)
                instrumentExpirationUnixTime += expirationSize
            }
        }

        for (const index in this.active.optionSpecial) {
            const specialInstrument = this.active.optionSpecial[index]
            if (!specialInstrument.isEnabled) {
                continue
            }
            const expirationSize = specialInstrument.title
            const key = `${this.active.id},${expirationSize},${specialInstrument.expiredAt.toISOString()}`
            generatedInstrumentsKeys.push(key)
            if (!this.instruments.has(key)) {
                this.instruments.set(key,
                    new BinaryOptionsActiveInstrument(
                        this.active.id,
                        expirationSize,
                        specialInstrument.expiredAt,
                        this.active.deadtime,
                        this.active.profitCommissionPercent,
                    )
                )
            }
            this.instruments.get(key)!.update(this.active.deadtime, this.active.profitCommissionPercent)
        }

        for (const index in this.instruments) {
            if (!generatedInstrumentsKeys.includes(index)) {
                this.instruments.delete(index)
            }
        }

        this.scheduleNextGeneration()
    }

    /**
     * Applies a new commission to all generated instruments.
     * @param commission - Commission percent.
     * @internal
     */
    updateProfitCommission(commission: number): void {
        for (const instrument of this.instruments.values()) {
            instrument.profitCommissionPercent = commission
        }
    }

    /**
     * Closes the instance.
     */
    public close() {
        if (this.intervalId) {
            clearInterval(this.intervalId)
        }
    }
}

/**
 * Binary options active's instrument refreshable class.
 */
export class BinaryOptionsActiveInstrument {
    /**
     * Creates instance of the class.
     * @param activeId - Instrument's active ID.
     * @param expirationSize - Instrument's expiration size.
     * @param expiredAt - The time when the instrument will be expired.
     * @param deadtime - How many seconds before expiration time the ability to purchase options for this instrument will not be allowed.
     * @param profitCommissionPercent - The commission is taken from 100% of the profit. Therefore, income percent can be calculated using the following formula: `profitIncomePercent=100-profitCommissionPercent`.
     * @internal
     * @private
     */
    public constructor(
        public readonly activeId: number,
        public readonly expirationSize: number | string,
        public readonly expiredAt: Date,
        public deadtime: number,
        public profitCommissionPercent: number,
    ) {
    }

    /**
     * Checks availability for buy option at specified time.
     * @param at - Time for which the check is performed.
     */
    public isAvailableForBuyAt(at: Date): boolean {
        return this.purchaseEndTime().getTime() > at.getTime()
    }

    /**
     * Returns the time until which it is possible to open trades that will fall into the current expiration.
     * @returns {Date}
     */
    public purchaseEndTime(): Date {
        return new Date(this.expiredAt.getTime() - this.deadtime * 1000);
    }

    /**
     * Returns the remaining duration in milliseconds for which it is possible to purchase options.
     * @param {Date} currentTime - The current time.
     * @returns {number} - The remaining duration in milliseconds.
     */
    public durationRemainingForPurchase(currentTime: Date): number {
        return this.purchaseEndTime().getTime() - currentTime.getTime();
    }

    /**
     * Returns profit percent.
     */
    public profitPercent(): number {
        return 100 - this.profitCommissionPercent
    }

    /**
     * Updates the instance from DTO.
     * @param deadtime - How many seconds before expiration time the ability to purchase options for this instrument will not be allowed.
     * @private
     */
    update(deadtime: number, profitCommissionPercent?: number): void {
        this.deadtime = deadtime
        if (profitCommissionPercent !== undefined) {
            this.profitCommissionPercent = profitCommissionPercent
        }
    }
}

/**
 * Binary options active's special instrument class.
 */
export class BinaryOptionsActiveSpecialInstrument {
    /**
     * Instrument's title.
     */
    public title: string

    /**
     * Is instrument allowed to trade.
     */
    public isEnabled: boolean

    /**
     * Instrument's expiration time.
     */
    public expiredAt: Date

    /**
     * Creates instance from DTO.
     * @param msg - Instrument's data transfer object.
     * @internal
     * @private
     */
    public constructor(msg: InitializationDataV3BinaryActiveSpecialInstrument) {
        this.title = msg.title
        this.isEnabled = msg.enabled
        this.expiredAt = new Date(msg.expiredAt * 1000)
    }
}

/**
 * Binary options option order class.
 */
export class BinaryOptionsOption {
    /**
     * Option's ID.
     */
    public id: number

    /**
     * Option's active ID.
     */
    public activeId: number

    /**
     * Option's price direction.
     */
    public direction: BinaryOptionsDirection

    /**
     * Option's expiration time.
     */
    public expiredAt: Date

    /**
     * Option's amount of the initial investment.
     */
    public price: number

    /**
     * Option's profit income percent.
     */
    public profitIncomePercent: number

    /**
     * The time when the option was purchased.
     */
    public openedAt: Date

    /**
     * The {@link CurrentQuote.value value} of the quote at which the option was purchased.
     */
    public openQuoteValue: number

    /**
     * Create instance from DTO.
     * @param msg - Option's data transfer object.
     * @internal
     * @private
     */
    public constructor(msg: BinaryOptionsOptionV1) {
        this.id = msg.id
        this.activeId = msg.activeId
        this.direction = <BinaryOptionsDirection>msg.direction
        this.expiredAt = new Date(msg.expired * 1000)
        this.price = msg.price
        this.profitIncomePercent = msg.profitIncome
        this.openedAt = new Date(msg.timeRate * 1000)
        this.openQuoteValue = msg.value
    }
}

/**
 * Don't use this class directly from your code. Use {@link ClientSdk.digitalOptions} static method instead.
 *
 * Digital options facade class.
 */
export class DigitalOptions {
    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Underlyings current state.
     * @private
     */
    private underlyings: Map<number, DigitalOptionsUnderlying> = new Map<number, DigitalOptionsUnderlying>()

    /**
     * Creates instance from DTO.
     * @param underlyingList - Underlyings data transfer object.
     * @param wsApiClient - Instance of WebSocket API client.
     * @internal
     * @private
     */
    private constructor(underlyingList: DigitalOptionInstrumentsUnderlyingListV3, wsApiClient: WsApiClient) {
        this.wsApiClient = wsApiClient

        for (const index in underlyingList.underlying) {
            const underlying = underlyingList.underlying[index]
            this.underlyings.set(underlying.activeId, new DigitalOptionsUnderlying(underlying, wsApiClient))
        }
    }

    /**
     * Subscribes on underlyings updates, requests current state of underlyings, puts the state into this class instance and returns it.
     * @param wsApiClient - Instance of WebSocket API client.
     */
    public static async create(wsApiClient: WsApiClient): Promise<DigitalOptions> {
        const request = new SubscribeDigitalOptionInstrumentsUnderlyingListChangedV3()
        await wsApiClient.subscribe<DigitalOptionInstrumentsUnderlyingListChangedV3>(request, (event) => {
            if (event.type !== 'digital-option') {
                return
            }
            digitalOptionsFacade.updateUnderlyings(event)
        })
        const underlyingList = await wsApiClient.doRequest<DigitalOptionInstrumentsUnderlyingListV3>(new CallDigitalOptionInstrumentsGetUnderlyingListV3(true))
        const digitalOptionsFacade = new DigitalOptions(underlyingList, wsApiClient)
        return digitalOptionsFacade
    }

    /**
     * Returns list of underlyings available for buy at specified time.
     * @param at - Time for which the check is performed.
     */
    public getUnderlyingsAvailableForTradingAt(at: Date): DigitalOptionsUnderlying[] {
        const list = []
        for (const [activeId] of this.underlyings) {
            if (this.underlyings.get(activeId)!.isAvailableForTradingAt(at)) {
                list.push(this.underlyings.get(activeId)!)
            }
        }
        return list
    }

    /**
     * Makes request for buy digital option.
     * @param instrument - The instrument for which the option is purchased.
     * @param strikePrice - The strike price by which the option is purchased. Can be digit number or string 'SPT'. SPT is a spot strike that is always equal to the {@link CurrentQuote.value value} of the current underlying quote.
     * @param direction - Direction of price change.
     * @param amount - The amount of the initial investment.
     * @param balance - The balance from which the initial investment will be written off and upon successful closing of the position, profit will be credited to this balance.
     */
    public async buy(
        instrument: DigitalOptionsUnderlyingInstrument,
        strikePrice: string,
        direction: DigitalOptionsDirection,
        amount: number,
        balance: Balance,
    ): Promise<DigitalOptionsOrder> {
        const strike = instrument.getStrikeByPriceAndDirection(strikePrice, direction)
        const request = new CallDigitalOptionsPlaceDigitalOptionV3(
            instrument.assetId,
            strike.symbol,
            instrument.index,
            amount,
            balance.id
        )
        const response = await this.wsApiClient.doRequest<DigitalOptionPlacedV3>(request)
        return new DigitalOptionsOrder(response)
    }

    /**
     * Shortcut for buy option on spot strike.
     * @param instrument - The instrument for which the option is purchased.
     * @param direction - Direction of price change.
     * @param amount - The amount of the initial investment.
     * @param balance - The balance from which the initial investment will be written off and upon successful closing of the position, profit will be credited to this balance.     */
    public buySpotStrike(
        instrument: DigitalOptionsUnderlyingInstrument,
        direction: DigitalOptionsDirection,
        amount: number,
        balance: Balance,
    ): Promise<DigitalOptionsOrder> {
        return this.buy(instrument, 'SPT', direction, amount, balance)
    }

    /**
     * Updates instance from DTO.
     * @param msg - Underlyings data transfer object.
     * @private
     */
    private updateUnderlyings(msg: DigitalOptionInstrumentsUnderlyingListChangedV3): void {
        for (const index in msg.underlying) {
            const underlying = msg.underlying[index]
            if (this.underlyings.has(underlying.activeId)) {
                this.underlyings.get(underlying.activeId)!.update(underlying)
            } else {
                this.underlyings.set(underlying.activeId, new DigitalOptionsUnderlying(underlying, this.wsApiClient))
            }
        }
    }

    /**
     * Closes the instance.
     */
    public close() {
        this.underlyings.forEach((underlying) => {
            underlying.close()
        })
    }
}

/**
 * Digital options direction of price change.
 */
export enum DigitalOptionsDirection {
    /**
     * The decision is that the price will go up.
     */
    Call = 'call',

    /**
     * The decision is that the price will go down.
     */
    Put = 'put',
}

/**
 * Margin direction.
 */
export enum MarginDirection {
    Buy = 'buy',
    Sell = 'sell',
}

/**
 * Digital options underlying refreshable class.
 */
export class DigitalOptionsUnderlying {
    /**
     * Underlying active ID.
     */
    public activeId: number

    /**
     * Is trading suspended on the underlying.
     */
    public isSuspended: boolean

    /**
     * Underlying name (ticker/symbol).
     */
    public name: string

    /**
     * Underlying trading schedule.
     */
    public schedule: DigitalOptionsUnderlyingTradingSession[]

    /**
     * Instruments facade class instance.
     * @private
     */
    private instrumentsFacade: DigitalOptionsUnderlyingInstruments | undefined

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Creates instance from DTO.
     * @param msg - Underlying data transfer object.
     * @param wsApiClient - Instance of WebSocket API client.
     * @internal
     * @private
     */
    public constructor(msg: DigitalOptionInstrumentsUnderlyingListV3Underlying, wsApiClient: WsApiClient) {
        this.activeId = msg.activeId
        this.isSuspended = msg.isSuspended
        this.name = msg.name
        this.wsApiClient = wsApiClient

        this.schedule = []
        for (const index in msg.schedule) {
            const session = msg.schedule[index];
            this.schedule.push(new DigitalOptionsUnderlyingTradingSession(session.open, session.close))
        }
    }

    /**
     * Checks availability for trading at specified time.
     * @param at - Time for which the check is performed.
     */
    public isAvailableForTradingAt(at: Date): boolean {
        if (this.isSuspended) {
            return false
        }

        const atUnixTimeMilli = at.getTime()
        return this.schedule.findIndex((session: DigitalOptionsUnderlyingTradingSession): boolean => {
            return session.open.getTime() <= atUnixTimeMilli && session.close.getTime() >= atUnixTimeMilli
        }) >= 0
    }

    /**
     * Returns digital options active's instruments facade.
     */
    public async instruments(): Promise<DigitalOptionsUnderlyingInstruments> {
        if (!this.instrumentsFacade) {
            this.instrumentsFacade = await DigitalOptionsUnderlyingInstruments.create(this.activeId, this.wsApiClient)
        }

        return this.instrumentsFacade
    }

    /**
     * Updates the instance from DTO.
     * @param msg - Underlying data transfer object.
     * @private
     */
    update(msg: DigitalOptionInstrumentsUnderlyingListChangedV3Underlying): void {
        this.isSuspended = msg.isSuspended
        this.name = msg.name

        this.schedule = []
        for (const index in msg.schedule) {
            const session = msg.schedule[index];
            this.schedule.push(new DigitalOptionsUnderlyingTradingSession(session.open, session.close))
        }
    }

    /**
     * Closes the instance.
     */
    public close() {
        if (this.instrumentsFacade) {
            this.instrumentsFacade.close()
        }
    }
}

/**
 * Digital options active trading session class.
 */
export class DigitalOptionsUnderlyingTradingSession {
    /**
     * Start time of trading session.
     */
    public open: Date

    /**
     * End time of trading session.
     */
    public close: Date

    /**
     * Initialises class instance from DTO.
     * @param openTs - Unix time of session start.
     * @param closeTs - Unix time of session end.
     * @internal
     * @private
     */
    public constructor(openTs: number, closeTs: number) {
        this.open = new Date(openTs * 1000)
        this.close = new Date(closeTs * 1000)
    }
}

/**
 * Digital options underlying instruments facade class.
 */
export class DigitalOptionsUnderlyingInstruments {
    /**
     * Instruments current state.
     * @private
     */
    private instruments: Map<number, DigitalOptionsUnderlyingInstrument> = new Map<number, DigitalOptionsUnderlyingInstrument>()

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private wsApiClient: WsApiClient | undefined

    /**
     * Just private constructor. Use {@link DigitalOptionsUnderlyingInstruments.create create} instead.
     * @internal
     * @private
     */
    private constructor() {
    }

    /**
     * Subscribes on underlying instruments updates, requests current state of underlying instruments, puts the state into this class instance and returns it.
     * @param assetId
     * @param wsApiClient
     */
    public static async create(assetId: number, wsApiClient: WsApiClient): Promise<DigitalOptionsUnderlyingInstruments> {
        const instrumentsFacade = new DigitalOptionsUnderlyingInstruments()
        instrumentsFacade.wsApiClient = wsApiClient

        await wsApiClient.subscribe<DigitalOptionInstrumentsInstrumentGeneratedV3>(
            new SubscribeDigitalOptionInstrumentsInstrumentGeneratedV3(assetId), (event) => {
                if (event.instrumentType !== 'digital-option' || event.assetId !== assetId) {
                    return
                }
                instrumentsFacade.syncInstrumentFromEvent(event)
            })

        const instruments = await wsApiClient.doRequest<DigitalOptionInstrumentsInstrumentsV3>(new CallDigitalOptionInstrumentsGetInstrumentsV3(assetId))
        instrumentsFacade.syncInstrumentsFromResponse(instruments)

        return instrumentsFacade
    }

    /**
     * Returns list of instruments available for buy at specified time.
     * @param at - Time for which the check is performed.
     */
    public getAvailableForBuyAt(at: Date): DigitalOptionsUnderlyingInstrument[] {
        const list = []
        for (const [index] of this.instruments) {
            if (this.instruments.get(index)!.isAvailableForBuyAt(at)) {
                list.push(this.instruments.get(index)!)
            }
        }
        return list
    }

    /**
     * Updates the instance from DTO.
     * @param msg - Instrument data transfer object.
     * @private
     */
    private syncInstrumentFromEvent(msg: DigitalOptionInstrumentsInstrumentGeneratedV3) {
        if (!this.instruments.has(msg.index)) {
            this.instruments.set(msg.index, new DigitalOptionsUnderlyingInstrument(msg, this.wsApiClient!))
        } else {
            this.instruments.get(msg.index)!.sync(msg)
        }
    }

    /**
     * Updates the instance from DTO.
     * @param msg - Instruments data transfer object.
     * @private
     */
    private syncInstrumentsFromResponse(msg: DigitalOptionInstrumentsInstrumentsV3) {
        const indexes = []
        for (const index in msg.instruments) {
            const instrument = msg.instruments[index]
            indexes.push(instrument.index)
            this.syncInstrumentFromResponse(instrument)
        }

        for (const [index] of this.instruments) {
            if (!indexes.includes(this.instruments.get(index)!.index)) {
                this.instruments.delete(index)
            }
        }
    }

    /**
     * Updates the instance from DTO.
     * @param msg - Instrument data transfer object.
     * @private
     */
    private syncInstrumentFromResponse(msg: DigitalOptionInstrumentsInstrumentsV3Instrument) {
        if (!this.instruments.has(msg.index)) {
            this.instruments.set(msg.index, new DigitalOptionsUnderlyingInstrument(msg, this.wsApiClient!))
        } else {
            this.instruments.get(msg.index)!.sync(msg)
        }
    }

    /**
     * Closes the instance.
     */
    public close() {
        this.instruments.forEach((instrument) => {
            instrument.close()
        })
    }
}

/**
 * Digital options underlying instrument refreshable class.
 */
export class DigitalOptionsUnderlyingInstrument {
    /**
     * Instrument's active ID.
     */
    public assetId: number

    /**
     * Instrument's deadtime. How many seconds before expiration time the ability to purchase options for this instrument will not be allowed.
     */
    public deadtime: number

    /**
     * Instrument's expiration time.
     */
    public expiration: Date

    /**
     * Instrument's ID.
     */
    public index: number

    /**
     * Instrument's type.
     */
    public instrumentType: string

    /**
     * Instrument's period (expiration size).
     */
    public period: number

    /**
     * Instrument's strikes.
     */
    public strikes: Map<string, DigitalOptionsUnderlyingInstrumentStrike> = new Map<string, DigitalOptionsUnderlyingInstrumentStrike>()


    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Timer for periodical actives list update.
     * @private
     */
    private intervalId: NodeJS.Timeout | undefined

    /**
     * Creates instance from DTO.
     * @param msg - Instrument data transfer object.
     * @param wsApiClient
     * @internal
     * @private
     */
    public constructor(msg: {
        /**
         * Instrument's asset (active) ID.
         */
        assetId: number

        /**
         * Instrument's deadtime.
         */
        deadtime: number,

        /**
         * Instrument's expiration UNIX time.
         */
        expiration: number,

        /**
         * Instrument's ID.
         */
        index: number,

        /**
         * Instrument's type.
         */
        instrumentType: string,

        /**
         * Instrument's period (expiration size).
         */
        period: number,

        /**
         * Instrument's strikes.
         */
        data: {
            /**
             * Strike's direction of price change.
             */
            direction: string,

            /**
             * Strike's price.
             */
            strike: string,

            /**
             * Strike's symbol.
             */
            symbol: string,
        }[],
    }, wsApiClient: WsApiClient) {
        this.wsApiClient = wsApiClient
        this.assetId = msg.assetId
        this.deadtime = msg.deadtime
        this.expiration = new Date(msg.expiration * 1000)
        this.index = msg.index
        this.instrumentType = msg.instrumentType
        this.period = msg.period
        for (const index in msg.data) {
            this.strikes.set(msg.data[index].symbol, new DigitalOptionsUnderlyingInstrumentStrike(msg.data[index]))
        }
    }

    /**
     * Checks availability for buy option at specified time.
     * @param at - Time for which the check is performed.
     */
    public isAvailableForBuyAt(at: Date): boolean {
        return this.purchaseEndTime().getTime() > at.getTime()
    }

    /**
     * Gets strike with specified price and direction.
     * @param price - Desired strike price.
     * @param direction - Desired strike direction of price change.
     */
    public getStrikeByPriceAndDirection(
        price: string,
        direction: DigitalOptionsDirection,
    ): DigitalOptionsUnderlyingInstrumentStrike {
        for (const strike of this.strikes.values()) {
            if (strike.price === price && strike.direction === direction) {
                return strike;
            }
        }

        throw new Error(`Strike with price '${price}' and direction '${direction}' is not found`)
    }

    /**
     * Calculates profit percent for specified amount and strike price.
     *
     * @param amount
     * @param price
     */
    public profitPercent(amount: number, price: string = "SPT"): number {
        const callStrike = this.getStrikeByPriceAndDirection(price, DigitalOptionsDirection.Call)
        if (callStrike.ask === undefined || callStrike.bid === undefined) {
            throw new Error(`Can't get profit percent for strike with price '${price}' because ask/bid prices are undefined`)
        }

        const callProfitPercent = (100 / callStrike.ask * amount - amount) / amount * 100

        const putStrike = this.getStrikeByPriceAndDirection(price, DigitalOptionsDirection.Put)
        if (putStrike.ask === undefined || putStrike.bid === undefined) {
            throw new Error(`Can't get profit percent for strike with price '${price}' because ask/bid prices are undefined`)
        }

        const putProfitPercent = (100 / putStrike.ask * amount - amount) / amount * 100

        return Math.floor(Math.min(callProfitPercent, putProfitPercent));
    }

    /**
     * Returns the time until which it is possible to open trades that will fall into the current expiration.
     * @returns {Date}
     */
    public purchaseEndTime(): Date {
        return new Date(this.expiration.getTime() - this.deadtime * 1000);
    }

    /**
     * Subscribes on strikes ask/bid prices updates.
     */
    public async subscribeOnStrikesAskBidPrices() {
        const request = new SubscribeTradingSettingsDigitalOptionClientPriceGeneratedV1('digital-option', this.assetId, this.index)
        await this.wsApiClient.subscribe<DigitalOptionClientPriceGeneratedV1>(request, (event) => {
            this.syncAskBidPricesFromEvent(event)
        })

        this.intervalId = setInterval(() => {
            if (this.wsApiClient.currentTime.unixMilliTime >= this.expiration.getTime()) {
                this.wsApiClient.unsubscribe<DigitalOptionClientPriceGeneratedV1>(request)
                clearInterval(this.intervalId);
            }
        }, 1000);
    }

    /**
     * Returns the remaining duration in milliseconds for which it is possible to purchase options.
     * @param {Date} currentTime - The current time.
     * @returns {number} - The remaining duration in milliseconds.
     */
    public durationRemainingForPurchase(currentTime: Date): number {
        return this.purchaseEndTime().getTime() - currentTime.getTime();
    }

    /**
     * Updates the instance from DTO.
     * @param msg - Instrument data transfer object.
     */
    sync(msg: DigitalOptionInstrumentsInstrumentGeneratedV3): void {
        this.assetId = msg.assetId
        this.deadtime = msg.deadtime
        this.expiration = new Date(msg.expiration * 1000)
        this.instrumentType = msg.instrumentType
        this.period = msg.period
        this.strikes = new Map<string, DigitalOptionsUnderlyingInstrumentStrike>()
        for (const index in msg.data) {
            this.strikes.set(msg.data[index].symbol, new DigitalOptionsUnderlyingInstrumentStrike(msg.data[index]))
        }
    }

    private syncAskBidPricesFromEvent(msg: DigitalOptionClientPriceGeneratedV1): void {
        msg.prices.map((price) => {
            const callSymbol = this.strikes.get(price.call.symbol)
            if (callSymbol) {
                callSymbol.ask = price.call.ask
                callSymbol.bid = price.call.bid
            }

            const putSymbol = this.strikes.get(price.put.symbol)
            if (putSymbol) {
                putSymbol.ask = price.put.ask
                putSymbol.bid = price.put.bid
            }
        })
    }

    /**
     * Closes the instance.
     */
    public close() {
        if (this.intervalId) {
            clearInterval(this.intervalId)
        }
    }
}

/**
 * Digital options underlying instrument strike class.
 */
export class DigitalOptionsUnderlyingInstrumentStrike {
    /**
     * Direction of price change.
     */
    public direction: DigitalOptionsDirection

    /**
     * Strike's price. Can be digit number or string 'SPT'. SPT is a spot strike that is always equal to the {@link CurrentQuote.value value} of the current underlying quote.
     */
    public price: string

    /**
     * Strike's symbol.
     */
    public symbol: string

    /**
     * Ask price.
     */
    public ask?: number

    /**
     * Bid price.
     */
    public bid?: number

    /**
     * Creates instance from DTO.
     * @param msg - Strike data transfer object.
     * @internal
     * @private
     */
    public constructor(msg: {
        /**
         * Direction of price change.
         */
        direction: string,

        /**
         * Strike price.
         */
        strike: string,

        /**
         * Strike symbol.
         */
        symbol: string,
    }) {
        this.direction = <DigitalOptionsDirection>msg.direction
        this.price = msg.strike
        this.symbol = msg.symbol
    }
}

/**
 * Digital options order (option) class.
 */
export class DigitalOptionsOrder {
    /**
     * Order's ID.
     */
    public id: number

    /**
     * Creates instance from DTO.
     * @param msg - Order data transfer object.
     * @internal
     * @private
     */
    public constructor(msg: DigitalOptionPlacedV3) {
        this.id = msg.id
    }
}

/**
 * Margin order class.
 */
export class MarginOrder {
    /**
     * Order's ID.
     */
    public id: number

    /**
     * Creates instance from DTO.
     * @param msg - Order data transfer object.
     * @internal
     * @private
     */
    public constructor(msg: MarginOrderPlacedV1) {
        this.id = msg.id
    }
}

export class MarginForex {
    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Shared quotes facade.
     * @private
     */
    private readonly quotes: Quotes

    /**
     * Shared exchange rates facade.
     * @private
     */
    private readonly exchangeRates: ExchangeRates

    /**
     * Underlyings current state.
     * @private
     */
    private underlyings: Map<number, MarginUnderlying> = new Map<number, MarginUnderlying>()

    /**
     * Creates instance from DTO.
     * @param underlyingList - Underlyings data transfer object.
     * @param wsApiClient - Instance of WebSocket API client.
     * @param quotes - Shared quotes facade.
     * @param exchangeRates - Shared exchange rates facade.
     * @internal
     * @private
     */
    private constructor(underlyingList: MarginInstrumentsUnderlyingListV1, wsApiClient: WsApiClient, quotes: Quotes, exchangeRates: ExchangeRates) {
        this.wsApiClient = wsApiClient
        this.quotes = quotes
        this.exchangeRates = exchangeRates

        for (const index in underlyingList.items) {
            const underlying = underlyingList.items[index]
            this.underlyings.set(underlying.activeId, new MarginUnderlying(underlying, "forex", wsApiClient))
        }
    }

    /**
     * Subscribes on underlyings updates, requests current state of underlyings, puts the state into this class instance and returns it.
     * @param wsApiClient - Instance of WebSocket API client.
     * @param quotes - Shared quotes facade.
     * @param exchangeRates - Shared exchange rates facade.
     */
    public static async create(wsApiClient: WsApiClient, quotes: Quotes, exchangeRates: ExchangeRates): Promise<MarginForex> {
        const request = new SubscribeMarginInstrumentsUnderlyingListChangedV1("forex")
        await wsApiClient.subscribe<MarginInstrumentsUnderlyingListChangedV1>(request, (event) => {
            marginForexFacade.updateUnderlyings(event)
        })
        const underlyingList = await wsApiClient.doRequest<MarginInstrumentsUnderlyingListV1>(
            new CallMarginInstrumentsGetUnderlyingListV1("forex")
        )
        const marginForexFacade = new MarginForex(underlyingList, wsApiClient, quotes, exchangeRates)
        return marginForexFacade
    }

    /**
     * Builds a refreshable margin calculation for the given instrument and balance.
     * @param instrument - The margin instrument to calculate for.
     * @param count - Trade size = quantity * instrument.lotSize (Forex lotSize = 100000, CFD/Crypto = 1),
     *   the same already-lot-multiplied value you pass to buy(). A bare quantity makes the Forex margin
     *   come out 100000x too small (e.g. 0.2 instead of 20000).
     * @param balance - Balance defining the account currency.
     * @param direction - Trade direction; if omitted, the mid price is used.
     * @param pendingPrice - Price for pending (stop/limit) orders; overrides the direction price.
     */
    public calculateMargin(
        instrument: MarginUnderlyingInstrument,
        count: number,
        balance: Balance,
        direction: MarginDirection | null = null,
        pendingPrice: number | null = null,
    ): Promise<MarginCalculation> {
        return MarginCalculation.create(instrument, this.quotes, this.exchangeRates, count, balance, direction, pendingPrice)
    }

    /**
     * Makes request for buy margin active.
     * @param instrument - The instrument for which the option is purchased.
     * @param direction - Direction of price change.
     * @param count - Trade size = quantity * instrument.lotSize (Forex lotSize = 100000, CFD/Crypto = 1),
     *   NOT a bare quantity; the same value accepted by calculateMargin(). A bare quantity makes a Forex
     *   trade 100000x smaller than intended.
     * @param balance - The balance from which the initial investment will be written off and upon successful closing of the position, profit will be credited to this balance.
     * @param stopLoss
     * @param takeProfit
     */
    public async buy(
        instrument: MarginUnderlyingInstrument,
        direction: MarginDirection,
        count: number,
        balance: Balance,
        stopLoss: MarginTradingTPSL | null = null,
        takeProfit: MarginTradingTPSL | null = null,
    ): Promise<MarginOrder> {
        const request = new CallMarginPlaceMarketOrderV1(
            direction,
            balance.id,
            count.toString(),
            instrument.id,
            instrument.activeId,
            instrument.calculateLeverageProfile(balance).toString(),
            "forex",
            stopLoss,
            takeProfit,
        )
        const response = await this.wsApiClient.doRequest<MarginOrderPlacedV1>(request)
        return new MarginOrder(response)
    }

    /**
     * Makes stop order request for buy margin active.
     * If the stop order price is on the opposite side of the current market price, it will be converted to a limit order.
     * @param instrument
     * @param direction
     * @param count - Trade size = quantity * instrument.lotSize (Forex lotSize = 100000, CFD/Crypto = 1),
     *   NOT a bare quantity; the same value accepted by calculateMargin(). A bare quantity makes a Forex
     *   trade 100000x smaller than intended.
     * @param balance
     * @param stopPrice
     * @param takeProfit
     * @param stopLoss
     */
    public async buyStop(
        instrument: MarginUnderlyingInstrument,
        direction: MarginDirection,
        count: number,
        balance: Balance,
        stopPrice: number,
        stopLoss: MarginTradingTPSL | null = null,
        takeProfit: MarginTradingTPSL | null = null,
    ): Promise<MarginOrder> {
        const request = new CallMarginPlaceStopOrderV1(
            direction,
            balance.id,
            count.toString(),
            stopPrice.toString(),
            instrument.id,
            instrument.activeId,
            instrument.calculateLeverageProfile(balance).toString(),
            'forex',
            stopLoss,
            takeProfit,
        )
        const response = await this.wsApiClient.doRequest<MarginOrderPlacedV1>(request)
        return new MarginOrder(response)
    }

    /**
     * Makes limit order request for buy margin active.
     * If the limit order price is on the opposite side of the current market price, it will be converted to a stop order.
     * @param instrument
     * @param direction
     * @param count - Trade size = quantity * instrument.lotSize (Forex lotSize = 100000, CFD/Crypto = 1),
     *   NOT a bare quantity; the same value accepted by calculateMargin(). A bare quantity makes a Forex
     *   trade 100000x smaller than intended.
     * @param balance
     * @param limitPrice
     * @param stopLoss
     * @param takeProfit
     */
    public async buyLimit(
        instrument: MarginUnderlyingInstrument,
        direction: MarginDirection,
        count: number,
        balance: Balance,
        limitPrice: number,
        stopLoss: MarginTradingTPSL | null = null,
        takeProfit: MarginTradingTPSL | null = null,
    ): Promise<MarginOrder> {
        const request = new CallMarginPlaceLimitOrderV1(
            direction,
            balance.id,
            count.toString(),
            limitPrice.toString(),
            instrument.id,
            instrument.activeId,
            instrument.calculateLeverageProfile(balance).toString(),
            'forex',
            stopLoss,
            takeProfit,
        )
        const response = await this.wsApiClient.doRequest<MarginOrderPlacedV1>(request)
        return new MarginOrder(response)
    }

    /**
     * Returns list of underlyings available for buy at specified time.
     * @param at - Time for which the check is performed.
     */
    public getUnderlyingsAvailableForTradingAt(at: Date): MarginUnderlying[] {
        const list = []
        for (const [activeId] of this.underlyings) {
            if (this.underlyings.get(activeId)!.isAvailableForTradingAt(at)) {
                list.push(this.underlyings.get(activeId)!)
            }
        }
        return list
    }

    /**
     * Updates instance from DTO.
     * @param msg - Underlyings data transfer object.
     * @private
     */
    private updateUnderlyings(msg: MarginInstrumentsUnderlyingListChangedV1): void {
        for (const index in msg.items) {
            const underlying = msg.items[index]
            if (this.underlyings.has(underlying.activeId)) {
                this.underlyings.get(underlying.activeId)!.update(underlying)
            } else {
                this.underlyings.set(underlying.activeId, new MarginUnderlying(underlying, "forex", this.wsApiClient))
            }
        }
    }
}

export class MarginCfd {
    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Shared quotes facade.
     * @private
     */
    private readonly quotes: Quotes

    /**
     * Shared exchange rates facade.
     * @private
     */
    private readonly exchangeRates: ExchangeRates

    /**
     * Underlyings current state.
     * @private
     */
    private underlyings: Map<number, MarginUnderlying> = new Map<number, MarginUnderlying>()

    /**
     * Creates instance from DTO.
     * @param underlyingList - Underlyings data transfer object.
     * @param wsApiClient - Instance of WebSocket API client.
     * @param quotes - Shared quotes facade.
     * @param exchangeRates - Shared exchange rates facade.
     * @internal
     * @private
     */
    private constructor(underlyingList: MarginInstrumentsUnderlyingListV1, wsApiClient: WsApiClient, quotes: Quotes, exchangeRates: ExchangeRates) {
        this.wsApiClient = wsApiClient
        this.quotes = quotes
        this.exchangeRates = exchangeRates

        for (const index in underlyingList.items) {
            const underlying = underlyingList.items[index]
            this.underlyings.set(underlying.activeId, new MarginUnderlying(underlying, "cfd", wsApiClient))
        }
    }

    /**
     * Subscribes on underlyings updates, requests current state of underlyings, puts the state into this class instance and returns it.
     * @param wsApiClient - Instance of WebSocket API client.
     * @param quotes - Shared quotes facade.
     * @param exchangeRates - Shared exchange rates facade.
     */
    public static async create(wsApiClient: WsApiClient, quotes: Quotes, exchangeRates: ExchangeRates): Promise<MarginCfd> {
        const request = new SubscribeMarginInstrumentsUnderlyingListChangedV1("cfd")
        await wsApiClient.subscribe<MarginInstrumentsUnderlyingListChangedV1>(request, (event) => {
            marginForexFacade.updateUnderlyings(event)
        })
        const underlyingList = await wsApiClient.doRequest<MarginInstrumentsUnderlyingListV1>(
            new CallMarginInstrumentsGetUnderlyingListV1("cfd")
        )
        const marginForexFacade = new MarginCfd(underlyingList, wsApiClient, quotes, exchangeRates)
        return marginForexFacade
    }

    /**
     * Builds a refreshable margin calculation for the given instrument and balance.
     * @param instrument - The margin instrument to calculate for.
     * @param count - Trade size = quantity * instrument.lotSize (Forex lotSize = 100000, CFD/Crypto = 1),
     *   the same already-lot-multiplied value you pass to buy(). A bare quantity makes the Forex margin
     *   come out 100000x too small (e.g. 0.2 instead of 20000).
     * @param balance - Balance defining the account currency.
     * @param direction - Trade direction; if omitted, the mid price is used.
     * @param pendingPrice - Price for pending (stop/limit) orders; overrides the direction price.
     */
    public calculateMargin(
        instrument: MarginUnderlyingInstrument,
        count: number,
        balance: Balance,
        direction: MarginDirection | null = null,
        pendingPrice: number | null = null,
    ): Promise<MarginCalculation> {
        return MarginCalculation.create(instrument, this.quotes, this.exchangeRates, count, balance, direction, pendingPrice)
    }

    /**
     * Makes request for buy margin active.
     * @param instrument - The instrument for which the option is purchased.
     * @param direction - Direction of price change.
     * @param count - Trade size = quantity * instrument.lotSize (Forex lotSize = 100000, CFD/Crypto = 1),
     *   NOT a bare quantity; the same value accepted by calculateMargin(). A bare quantity makes a Forex
     *   trade 100000x smaller than intended.
     * @param balance - The balance from which the initial investment will be written off and upon successful closing of the position, profit will be credited to this balance.
     * @param takeProfit
     * @param stopLoss
     */
    public async buy(
        instrument: MarginUnderlyingInstrument,
        direction: MarginDirection,
        count: number,
        balance: Balance,
        stopLoss: MarginTradingTPSL | null = null,
        takeProfit: MarginTradingTPSL | null = null,
    ): Promise<MarginOrder> {
        const request = new CallMarginPlaceMarketOrderV1(
            direction,
            balance.id,
            count.toString(),
            instrument.id,
            instrument.activeId,
            instrument.calculateLeverageProfile(balance).toString(),
            "cfd",
            stopLoss,
            takeProfit,
        )
        const response = await this.wsApiClient.doRequest<MarginOrderPlacedV1>(request)
        return new MarginOrder(response)
    }

    /**
     * Makes stop order request for buy margin active.
     * If the stop order price is on the opposite side of the current market price, it will be converted to a limit order.
     * @param instrument
     * @param direction
     * @param count - Trade size = quantity * instrument.lotSize (Forex lotSize = 100000, CFD/Crypto = 1),
     *   NOT a bare quantity; the same value accepted by calculateMargin(). A bare quantity makes a Forex
     *   trade 100000x smaller than intended.
     * @param balance
     * @param stopPrice
     * @param takeProfit
     * @param stopLoss
     */
    public async buyStop(
        instrument: MarginUnderlyingInstrument,
        direction: MarginDirection,
        count: number,
        balance: Balance,
        stopPrice: number,
        stopLoss: MarginTradingTPSL | null = null,
        takeProfit: MarginTradingTPSL | null = null,
    ): Promise<MarginOrder> {
        const request = new CallMarginPlaceStopOrderV1(
            direction,
            balance.id,
            count.toString(),
            stopPrice.toString(),
            instrument.id,
            instrument.activeId,
            instrument.calculateLeverageProfile(balance).toString(),
            'cfd',
            stopLoss,
            takeProfit,
        )
        const response = await this.wsApiClient.doRequest<MarginOrderPlacedV1>(request)
        return new MarginOrder(response)
    }

    /**
     * Makes limit order request for buy margin active.
     * If the limit order price is on the opposite side of the current market price, it will be converted to a stop order.
     * @param instrument
     * @param direction
     * @param count - Trade size = quantity * instrument.lotSize (Forex lotSize = 100000, CFD/Crypto = 1),
     *   NOT a bare quantity; the same value accepted by calculateMargin(). A bare quantity makes a Forex
     *   trade 100000x smaller than intended.
     * @param balance
     * @param limitPrice
     * @param stopLoss
     * @param takeProfit
     */
    public async buyLimit(
        instrument: MarginUnderlyingInstrument,
        direction: MarginDirection,
        count: number,
        balance: Balance,
        limitPrice: number,
        stopLoss: MarginTradingTPSL | null = null,
        takeProfit: MarginTradingTPSL | null = null,
    ): Promise<MarginOrder> {
        const request = new CallMarginPlaceLimitOrderV1(
            direction,
            balance.id,
            count.toString(),
            limitPrice.toString(),
            instrument.id,
            instrument.activeId,
            instrument.calculateLeverageProfile(balance).toString(),
            'cfd',
            stopLoss,
            takeProfit,
        )
        const response = await this.wsApiClient.doRequest<MarginOrderPlacedV1>(request)
        return new MarginOrder(response)
    }

    /**
     * Returns list of underlyings available for buy at specified time.
     * @param at - Time for which the check is performed.
     */
    public getUnderlyingsAvailableForTradingAt(at: Date): MarginUnderlying[] {
        const list = []
        for (const [activeId] of this.underlyings) {
            if (this.underlyings.get(activeId)!.isAvailableForTradingAt(at)) {
                list.push(this.underlyings.get(activeId)!)
            }
        }
        return list
    }

    /**
     * Updates instance from DTO.
     * @param msg - Underlyings data transfer object.
     * @private
     */
    private updateUnderlyings(msg: MarginInstrumentsUnderlyingListChangedV1): void {
        for (const index in msg.items) {
            const underlying = msg.items[index]
            if (this.underlyings.has(underlying.activeId)) {
                this.underlyings.get(underlying.activeId)!.update(underlying)
            } else {
                this.underlyings.set(underlying.activeId, new MarginUnderlying(underlying, "cfd", this.wsApiClient))
            }
        }
    }
}

export class MarginCrypto {
    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Shared quotes facade.
     * @private
     */
    private readonly quotes: Quotes

    /**
     * Shared exchange rates facade.
     * @private
     */
    private readonly exchangeRates: ExchangeRates

    /**
     * Underlyings current state.
     * @private
     */
    private underlyings: Map<number, MarginUnderlying> = new Map<number, MarginUnderlying>()

    /**
     * Creates instance from DTO.
     * @param underlyingList - Underlyings data transfer object.
     * @param wsApiClient - Instance of WebSocket API client.
     * @param quotes - Shared quotes facade.
     * @param exchangeRates - Shared exchange rates facade.
     * @internal
     * @private
     */
    private constructor(underlyingList: MarginInstrumentsUnderlyingListV1, wsApiClient: WsApiClient, quotes: Quotes, exchangeRates: ExchangeRates) {
        this.wsApiClient = wsApiClient
        this.quotes = quotes
        this.exchangeRates = exchangeRates

        for (const index in underlyingList.items) {
            const underlying = underlyingList.items[index]
            this.underlyings.set(underlying.activeId, new MarginUnderlying(underlying, "crypto", wsApiClient))
        }
    }

    /**
     * Subscribes on underlyings updates, requests current state of underlyings, puts the state into this class instance and returns it.
     * @param wsApiClient - Instance of WebSocket API client.
     * @param quotes - Shared quotes facade.
     * @param exchangeRates - Shared exchange rates facade.
     */
    public static async create(wsApiClient: WsApiClient, quotes: Quotes, exchangeRates: ExchangeRates): Promise<MarginCrypto> {
        const request = new SubscribeMarginInstrumentsUnderlyingListChangedV1("crypto")
        await wsApiClient.subscribe<MarginInstrumentsUnderlyingListChangedV1>(request, (event) => {
            marginForexFacade.updateUnderlyings(event)
        })
        const underlyingList = await wsApiClient.doRequest<MarginInstrumentsUnderlyingListV1>(
            new CallMarginInstrumentsGetUnderlyingListV1("crypto")
        )
        const marginForexFacade = new MarginCrypto(underlyingList, wsApiClient, quotes, exchangeRates)
        return marginForexFacade
    }

    /**
     * Builds a refreshable margin calculation for the given instrument and balance.
     * @param instrument - The margin instrument to calculate for.
     * @param count - Trade size = quantity * instrument.lotSize (Forex lotSize = 100000, CFD/Crypto = 1),
     *   the same already-lot-multiplied value you pass to buy(). A bare quantity makes the Forex margin
     *   come out 100000x too small (e.g. 0.2 instead of 20000).
     * @param balance - Balance defining the account currency.
     * @param direction - Trade direction; if omitted, the mid price is used.
     * @param pendingPrice - Price for pending (stop/limit) orders; overrides the direction price.
     */
    public calculateMargin(
        instrument: MarginUnderlyingInstrument,
        count: number,
        balance: Balance,
        direction: MarginDirection | null = null,
        pendingPrice: number | null = null,
    ): Promise<MarginCalculation> {
        return MarginCalculation.create(instrument, this.quotes, this.exchangeRates, count, balance, direction, pendingPrice)
    }

    /**
     * Makes request for buy margin active.
     * @param instrument - The instrument for which the option is purchased.
     * @param direction - Direction of price change.
     * @param count - Trade size = quantity * instrument.lotSize (Forex lotSize = 100000, CFD/Crypto = 1),
     *   NOT a bare quantity; the same value accepted by calculateMargin(). A bare quantity makes a Forex
     *   trade 100000x smaller than intended.
     * @param balance - The balance from which the initial investment will be written off and upon successful closing of the position, profit will be credited to this balance.
     * @param stopLoss
     * @param takeProfit
     */
    public async buy(
        instrument: MarginUnderlyingInstrument,
        direction: MarginDirection,
        count: number,
        balance: Balance,
        stopLoss: MarginTradingTPSL | null = null,
        takeProfit: MarginTradingTPSL | null = null,
    ): Promise<MarginOrder> {
        const request = new CallMarginPlaceMarketOrderV1(
            direction,
            balance.id,
            count.toString(),
            instrument.id,
            instrument.activeId,
            instrument.calculateLeverageProfile(balance).toString(),
            "crypto",
            stopLoss,
            takeProfit,
        )
        const response = await this.wsApiClient.doRequest<MarginOrderPlacedV1>(request)
        return new MarginOrder(response)
    }

    /**
     * Makes stop order request for buy margin active.
     * If the stop order price is on the opposite side of the current market price, it will be converted to a limit order.
     * @param instrument
     * @param direction
     * @param count - Trade size = quantity * instrument.lotSize (Forex lotSize = 100000, CFD/Crypto = 1),
     *   NOT a bare quantity; the same value accepted by calculateMargin(). A bare quantity makes a Forex
     *   trade 100000x smaller than intended.
     * @param balance
     * @param stopPrice
     * @param takeProfit
     * @param stopLoss
     */
    public async buyStop(
        instrument: MarginUnderlyingInstrument,
        direction: MarginDirection,
        count: number,
        balance: Balance,
        stopPrice: number,
        stopLoss: MarginTradingTPSL | null = null,
        takeProfit: MarginTradingTPSL | null = null,
    ): Promise<MarginOrder> {
        const request = new CallMarginPlaceStopOrderV1(
            direction,
            balance.id,
            count.toString(),
            stopPrice.toString(),
            instrument.id,
            instrument.activeId,
            instrument.calculateLeverageProfile(balance).toString(),
            'crypto',
            stopLoss,
            takeProfit,
        )
        const response = await this.wsApiClient.doRequest<MarginOrderPlacedV1>(request)
        return new MarginOrder(response)
    }

    /**
     * Makes limit order request for buy margin active.
     * If the limit order price is on the opposite side of the current market price, it will be converted to a stop order.
     * @param instrument
     * @param direction
     * @param count - Trade size = quantity * instrument.lotSize (Forex lotSize = 100000, CFD/Crypto = 1),
     *   NOT a bare quantity; the same value accepted by calculateMargin(). A bare quantity makes a Forex
     *   trade 100000x smaller than intended.
     * @param balance
     * @param limitPrice
     * @param stopLoss
     * @param takeProfit
     */
    public async buyLimit(
        instrument: MarginUnderlyingInstrument,
        direction: MarginDirection,
        count: number,
        balance: Balance,
        limitPrice: number,
        stopLoss: MarginTradingTPSL | null = null,
        takeProfit: MarginTradingTPSL | null = null,
    ): Promise<MarginOrder> {
        const request = new CallMarginPlaceLimitOrderV1(
            direction,
            balance.id,
            count.toString(),
            limitPrice.toString(),
            instrument.id,
            instrument.activeId,
            instrument.calculateLeverageProfile(balance).toString(),
            'crypto',
            stopLoss,
            takeProfit,
        )
        const response = await this.wsApiClient.doRequest<MarginOrderPlacedV1>(request)
        return new MarginOrder(response)
    }

    /**
     * Returns list of underlyings available for buy at specified time.
     * @param at - Time for which the check is performed.
     */
    public getUnderlyingsAvailableForTradingAt(at: Date): MarginUnderlying[] {
        const list = []
        for (const [activeId] of this.underlyings) {
            if (this.underlyings.get(activeId)!.isAvailableForTradingAt(at)) {
                list.push(this.underlyings.get(activeId)!)
            }
        }
        return list
    }

    /**
     * Updates instance from DTO.
     * @param msg - Underlyings data transfer object.
     * @private
     */
    private updateUnderlyings(msg: MarginInstrumentsUnderlyingListChangedV1): void {
        for (const index in msg.items) {
            const underlying = msg.items[index]
            if (this.underlyings.has(underlying.activeId)) {
                this.underlyings.get(underlying.activeId)!.update(underlying)
            } else {
                this.underlyings.set(underlying.activeId, new MarginUnderlying(underlying, "crypto", this.wsApiClient))
            }
        }
    }
}

export class MarginUnderlying {
    /**
     * Underlying active ID.
     */
    public activeId: number

    /**
     * Margin instrument type (cfd/crypto/forex).
     * @private
     */
    private readonly marginInstrumentType: string

    /**
     * Is trading suspended on the underlying.
     */
    public isSuspended: boolean

    /**
     * Underlying name (ticker/symbol).
     */
    public name: string

    /**
     * Underlying trading schedule.
     */
    public schedule: MarginUnderlyingTradingSession[]

    /**
     * Instruments facade class instance.
     * @private
     */
    private instrumentsFacade: MarginUnderlyingInstruments | undefined

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Creates instance from DTO.
     * @param msg - Underlying data transfer object.
     * @param marginInstrumentType
     * @param wsApiClient - Instance of WebSocket API client.
     * @internal
     * @private
     */
    public constructor(msg: MarginInstrumentsUnderlyingListV1Item, marginInstrumentType: string, wsApiClient: WsApiClient) {
        this.activeId = msg.activeId
        this.marginInstrumentType = marginInstrumentType
        this.isSuspended = msg.isSuspended
        this.name = msg.name
        this.wsApiClient = wsApiClient

        this.schedule = []
        for (const index in msg.schedule) {
            const session = msg.schedule[index];
            this.schedule.push(new MarginUnderlyingTradingSession(session.open, session.close))
        }
    }

    /**
     * Checks availability for trading at specified time.
     * @param at - Time for which the check is performed.
     */
    public isAvailableForTradingAt(at: Date): boolean {
        if (this.isSuspended) {
            return false
        }

        const atUnixTimeMilli = at.getTime()
        return this.schedule.findIndex((session: MarginUnderlyingTradingSession): boolean => {
            return session.open.getTime() <= atUnixTimeMilli && session.close.getTime() >= atUnixTimeMilli
        }) >= 0
    }

    /**
     * Returns margin active's instruments facade.
     */
    public async instruments(): Promise<MarginUnderlyingInstruments> {
        if (!this.instrumentsFacade) {
            this.instrumentsFacade = await MarginUnderlyingInstruments.create(this.activeId, this.marginInstrumentType, this.wsApiClient)
        }

        return this.instrumentsFacade
    }

    /**
     * Updates the instance from DTO.
     * @param msg - Underlying data transfer object.
     * @private
     */
    update(msg: MarginInstrumentsUnderlyingListV1Item): void {
        this.isSuspended = msg.isSuspended
        this.name = msg.name

        this.schedule = []
        for (const index in msg.schedule) {
            const session = msg.schedule[index];
            this.schedule.push(new MarginUnderlyingTradingSession(session.open, session.close))
        }
    }
}


/**
 * Margin forex active trading session class.
 */
export class MarginUnderlyingTradingSession {
    /**
     * Start time of trading session.
     */
    public open: Date

    /**
     * End time of trading session.
     */
    public close: Date

    /**
     * Initialises class instance from DTO.
     * @param openTs - Unix time of session start.
     * @param closeTs - Unix time of session end.
     * @internal
     * @private
     */
    public constructor(openTs: number, closeTs: number) {
        this.open = new Date(openTs * 1000)
        this.close = new Date(closeTs * 1000)
    }
}


/**
 * Margin underlying instruments facade class.
 */
export class MarginUnderlyingInstruments {
    /**
     * Instruments current state.
     * @private
     */
    private instruments: Map<string, MarginUnderlyingInstrument> = new Map<string, MarginUnderlyingInstrument>()

    /**
     * Margin instrument type (cfd/crypto/forex).
     * @private
     */
    private readonly marginInstrumentType: string

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Just private constructor. Use {@link MarginUnderlyingInstruments.create create} instead.
     * @internal
     * @private
     */
    private constructor(marginInstrumentType: string, wsApiClient: WsApiClient) {
        this.marginInstrumentType = marginInstrumentType
        this.wsApiClient = wsApiClient
    }

    /**
     * Subscribes on underlying instruments updates, requests current state of underlying instruments, puts the state into this class instance and returns it.
     * @param activeId
     * @param marginInstrumentType
     * @param wsApiClient
     */
    public static async create(activeId: number, marginInstrumentType: string, wsApiClient: WsApiClient): Promise<MarginUnderlyingInstruments> {
        const instrumentsFacade = new MarginUnderlyingInstruments(marginInstrumentType, wsApiClient)

        const instruments = await wsApiClient.doRequest<MarginInstrumentsInstrumentsListV1>(
            new CallMarginInstrumentsGetInstrumentsListV1(activeId, marginInstrumentType)
        )

        instrumentsFacade.syncInstrumentsFromResponse(instruments)

        return instrumentsFacade
    }

    /**
     * Returns list of instruments available for buy at specified time.
     * @param at - Time for which the check is performed.
     */
    public getAvailableForBuyAt(at: Date): MarginUnderlyingInstrument[] {
        const list = []
        for (const [index] of this.instruments) {
            if (this.instruments.get(index)!.isAvailableForBuyAt(at)) {
                list.push(this.instruments.get(index)!)
            }
        }
        return list
    }

    /**
     * Updates the instance from DTO.
     * @param msg - Instruments data transfer object.
     * @private
     */
    private syncInstrumentsFromResponse(msg: MarginInstrumentsInstrumentsListV1) {
        const instrumentIds = []
        for (const index in msg.items) {
            const instrument = msg.items[index]
            instrumentIds.push(instrument.id)
            this.syncInstrumentFromResponse(instrument)
        }

        for (const [index] of this.instruments) {
            if (!instrumentIds.includes(this.instruments.get(index)!.id)) {
                this.instruments.delete(index)
            }
        }
    }

    /**
     * Updates the instance from DTO.
     * @param msg - Instrument data transfer object.
     * @private
     */
    private syncInstrumentFromResponse(msg: MarginInstrumentsInstrumentsListV1Item) {
        if (!this.instruments.has(msg.id)) {
            this.instruments.set(msg.id, new MarginUnderlyingInstrument(msg, this.marginInstrumentType, this.wsApiClient))
        } else {
            this.instruments.get(msg.id)!.sync(msg)
        }
    }
}

/**
 * Margin underlying instruments facade class.
 */
export class MarginUnderlyingInstrument {
    /**
     * Instrument ID.
     */
    public id: string

    /**
     * Active ID of the instrument.
     */
    public activeId: number

    /**
     * Allow long positions.
     */
    public allowLongPosition: boolean

    /**
     * Allow short positions.
     */
    public allowShortPosition: boolean

    /**
     * Default leverage for the instrument.
     */
    public defaultLeverage: number

    /**
     * Leverage profile for the instrument.
     */
    public leverageProfile: number

    /**
     * Indicates if the instrument is suspended.
     */
    public isSuspended: boolean

    /**
     * The minimum amount when buying an asset.
     */
    public minQty: number

    /**
     * The step of the amount when buying an asset.
     */
    public qtyStep: number

    /**
     * Active trading schedule.
     */
    public tradable: MarginUnderlyingInstrumentTradable

    /**
     * Dynamic leverage profiles.
     */
    public dynamicLeverageProfiles: MarginInstrumentsInstrumentsListV1DynamicLeverageProfile[]

    /**
     * Margin instrument type (cfd/crypto/forex). Determines the lot size and the margin currency side.
     */
    public readonly marginInstrumentType: string

    /**
     * Instance of WebSocket API client.
     * @private
     */
    private readonly wsApiClient: WsApiClient

    /**
     * Cached underlying active metadata (pip scale, currency pair), lazily loaded.
     * @private
     */
    private activeMetaPromise: Promise<ActiveV5> | undefined

    /**
     * Creates instance from DTO.
     * @param msg - Instrument data transfer object.
     * @param marginInstrumentType - Margin instrument type (cfd/crypto/forex).
     * @param wsApiClient - Instance of WebSocket API client.
     * @internal
     * @private
     */
    public constructor(msg: MarginInstrumentsInstrumentsListV1Item, marginInstrumentType: string, wsApiClient: WsApiClient) {
        this.id = msg.id
        this.activeId = msg.activeId
        this.allowLongPosition = msg.allowLongPosition
        this.allowShortPosition = msg.allowShortPosition
        this.defaultLeverage = msg.defaultLeverage
        this.leverageProfile = msg.leverageProfile
        this.isSuspended = msg.isSuspended
        this.minQty = parseFloat(msg.minQty)
        this.qtyStep = parseFloat(msg.qtyStep)
        this.tradable = new MarginUnderlyingInstrumentTradable(msg.tradable.from, msg.tradable.to)
        this.dynamicLeverageProfiles = msg.dynamicLeverageProfile
        this.marginInstrumentType = marginInstrumentType
        this.wsApiClient = wsApiClient
    }

    /**
     * Checks availability for buy option at specified time.
     * @param at - Time for which the check is performed.
     */
    public isAvailableForBuyAt(at: Date): boolean {
        const atUnixTimeMilli = at.getTime()
        return this.tradable.from.getTime() <= atUnixTimeMilli && this.tradable.to.getTime() >= atUnixTimeMilli
    }

    /**
     * Returns the remaining duration in milliseconds for which it is possible to purchase options.
     * @param {Date} currentTime - The current time.
     * @returns {number} - The remaining duration in milliseconds.
     */
    public durationRemainingForPurchase(currentTime: Date): number {
        if (!this.isAvailableForBuyAt(currentTime)) {
            return 0
        }

        return this.tradable.to.getTime() - currentTime.getTime();
    }

    sync(msg: MarginInstrumentsInstrumentsListV1Item): void {
        this.id = msg.id
        this.activeId = msg.activeId
        this.allowLongPosition = msg.allowLongPosition
        this.allowShortPosition = msg.allowShortPosition
        this.defaultLeverage = msg.defaultLeverage
        this.leverageProfile = msg.leverageProfile
        this.isSuspended = msg.isSuspended
        this.minQty = parseFloat(msg.minQty)
        this.qtyStep = parseFloat(msg.qtyStep)
        this.tradable = new MarginUnderlyingInstrumentTradable(msg.tradable.from, msg.tradable.to)
        this.dynamicLeverageProfiles = msg.dynamicLeverageProfile
    }

    public calculateLeverageProfile(balance: Balance): number {
        if (!this.dynamicLeverageProfiles) {
            return this.defaultLeverage
        }

        if (!balance.equityUsd) {
            return this.defaultLeverage
        }

        if (this.dynamicLeverageProfiles.length === 1) {
            return this.dynamicLeverageProfiles[0].leverage
        }

        let leverage = this.defaultLeverage
        for (const index in this.dynamicLeverageProfiles) {
            const profile = this.dynamicLeverageProfiles[index]

            if (balance.equityUsd < profile.equity) {
                return leverage
            } else {
                leverage = profile.leverage
            }
        }

        return this.dynamicLeverageProfiles[this.dynamicLeverageProfiles.length - 1].leverage
    }

    /**
     * Lot size for the instrument's margin type (Forex = 100000, CFD/Crypto = 1). Multiply a quantity
     * by this to build the `count` accepted by {@link MarginForex.buy} and
     * {@link MarginForex.calculateMargin}.
     */
    public get lotSize(): number {
        return this.marginInstrumentType === 'forex' ? 100000 : 1
    }

    /**
     * Returns the instrument's pip scale (from the underlying active).
     */
    public async getPipScale(): Promise<number> {
        return (await this.activeMeta()).pipScale
    }

    /**
     * Returns the instrument's currency pair (base = left side, quote = right side).
     */
    public async getCurrencyPair(): Promise<{ base: string, quote: string }> {
        const meta = await this.activeMeta()
        return {base: meta.currencyLeftSide, quote: meta.currencyRightSide}
    }

    /**
     * Lazily loads and caches the underlying active metadata.
     * @private
     */
    private activeMeta(): Promise<ActiveV5> {
        if (!this.activeMetaPromise) {
            this.activeMetaPromise = this.wsApiClient.doRequest<ActiveV5>(new CallGetActiveV5(this.activeId))
        }
        return this.activeMetaPromise
    }
}

class MarginUnderlyingInstrumentTradable {
    /**
     * Start time of trading session.
     */
    public from: Date

    /**
     * End time of trading session.
     */
    public to: Date

    /**
     * Initialises class instance from DTO.
     * @param fromTs - Unix time of session start.
     * @param toTs - Unix time of session end.
     */
    public constructor(fromTs: number, toTs: number) {
        this.from = new Date(fromTs * 1000)
        this.to = new Date(toTs * 1000)
    }
}

/**
 * Refreshable margin calculation for a margin instrument.
 *
 * Margin and pip value are expressed in the balance/account currency and are recomputed whenever the
 * underlying quote, the exchange rate(s) or the balance equity change. Build it via
 * {@link MarginForex.calculateMargin} (or the {@link MarginCfd}/{@link MarginCrypto} equivalents).
 */
export class MarginCalculation {
    /**
     * Upper bound the {@link create} promise waits for the first quote/rate tick before resolving anyway.
     * Populated numbers normally arrive within a second; the cap only guards a silent (e.g. closed) market.
     * @private
     */
    private static readonly READY_TIMEOUT_MS = 10000

    /**
     * Required margin in the balance/account currency. Populated by the time the {@link create} promise
     * resolves; stays `undefined` only if the streams never ticked within {@link READY_TIMEOUT_MS}.
     */
    public margin: number | undefined

    /**
     * Pip (point) value in the balance/account currency. Populated by the time the {@link create} promise
     * resolves; stays `undefined` only if the streams never ticked within {@link READY_TIMEOUT_MS}.
     */
    public pipValue: number | undefined

    /**
     * Margin calculation updates observer.
     * @private
     */
    private onUpdateObserver: Observable<MarginCalculation> = new Observable<MarginCalculation>()

    /**
     * Use {@link MarginCalculation.create} instead.
     * @internal
     * @private
     */
    private constructor(
        private readonly instrument: MarginUnderlyingInstrument,
        private readonly pipScale: number,
        private readonly count: number, // = quantity * instrument.lotSize (Forex ×100000, CFD/Crypto ×1); already lot-multiplied, not a bare quantity
        private readonly balance: Balance,
        private readonly currentQuote: CurrentQuote,
        private readonly direction: MarginDirection | null,
        private readonly pendingPrice: number | null,
        private readonly marginRate: CurrentExchangeRate | null,
        private readonly pipRate: CurrentExchangeRate | null,
    ) {
        this.recompute()
    }

    /**
     * Resolves the live inputs (quote and 0..2 exchange-rate pairs) from the shared facades, wires
     * recomputation on every input tick, and returns the calculation.
     * @internal
     * @private
     */
    public static async create(
        instrument: MarginUnderlyingInstrument,
        quotes: Quotes,
        exchangeRates: ExchangeRates,
        // `count` = quantity * instrument.lotSize (already lot-multiplied) — the same value the facade's buy()/calculateMargin() received.
        count: number,
        balance: Balance,
        direction: MarginDirection | null = null,
        pendingPrice: number | null = null,
    ): Promise<MarginCalculation> {
        const pipScale = await instrument.getPipScale()
        const {base, quote} = await instrument.getCurrencyPair()
        const account = balance.currency.toUpperCase()
        const baseCurrency = base.toUpperCase()
        const quoteCurrency = quote.toUpperCase()
        const isForex = instrument.marginInstrumentType === 'forex'

        const currentQuote = await quotes.getCurrentQuoteForActive(instrument.activeId)

        // Pip value / PnL conversion: quote -> account via the account/quote pair (divide by ASK).
        // Skipped when the account currency already equals the quote currency.
        const pipRate = account === quoteCurrency
            ? null
            : await exchangeRates.getCurrentExchangeRate(account, quoteCurrency)

        let marginRate: CurrentExchangeRate | null
        if (isForex) {
            // Margin is computed in the BASE currency; convert base -> account via base/account (multiply by BID).
            // Skipped when the account currency equals the base currency.
            marginRate = account === baseCurrency
                ? null
                : await exchangeRates.getCurrentExchangeRate(baseCurrency, account)
        } else {
            // CFD/Crypto: margin is computed in the QUOTE currency; convert quote -> account using the SAME
            // account/quote pair as pip value (divide by ASK). One shared subscription, never two inverse ones.
            marginRate = pipRate
        }

        const calculation = new MarginCalculation(
            instrument, pipScale, count, balance, currentQuote, direction, pendingPrice, marginRate, pipRate,
        )

        currentQuote.subscribeOnUpdate(() => calculation.update())
        balance.subscribeOnUpdate(() => calculation.update())
        if (pipRate !== null) {
            pipRate.subscribeOnUpdate(() => calculation.update())
        }
        if (marginRate !== null && marginRate !== pipRate) {
            marginRate.subscribeOnUpdate(() => calculation.update())
        }

        // Don't hand back a half-built calculation: exchange-rate/quote streams push only on change and
        // carry no initial snapshot, so wait for the first tick that fills margin/pipValue before resolving.
        await calculation.waitUntilReady(MarginCalculation.READY_TIMEOUT_MS)

        return calculation
    }

    /**
     * Resolves once both {@link margin} and {@link pipValue} hold a value, or after `timeoutMs` if the
     * quote/exchange-rate streams stay silent (e.g. a closed market) — the calculation keeps updating
     * afterwards either way.
     * @private
     */
    private waitUntilReady(timeoutMs: number): Promise<void> {
        if (this.isReady()) {
            return Promise.resolve()
        }

        return new Promise<void>((resolve) => {
            const listener = () => {
                if (this.isReady()) {
                    clearTimeout(timer)
                    this.unsubscribeOnUpdate(listener)
                    resolve()
                }
            }

            const timer = setTimeout(() => {
                this.unsubscribeOnUpdate(listener)
                resolve()
            }, timeoutMs)

            this.subscribeOnUpdate(listener)
        })
    }

    /**
     * Whether both outputs have been computed from at least one input tick each.
     * @private
     */
    private isReady(): boolean {
        return this.margin !== undefined && this.pipValue !== undefined
    }

    /**
     * Computes the PnL of a take-profit / stop-loss order at the given trigger price.
     * @param openPrice - Position open (underlying) price.
     * @param tpslPrice - Take-profit / stop-loss trigger price.
     * @returns PnL in the balance/account currency, or `undefined` if the pip value is not yet available.
     */
    public pnlForTPSL(openPrice: number, tpslPrice: number): number | undefined {
        if (this.pipValue === undefined) {
            return undefined
        }
        const pip = Math.pow(10, -this.pipScale)
        const sign = this.direction === MarginDirection.Sell ? -1 : 1
        const quoteDiff = sign * (tpslPrice - openPrice)
        const points = quoteDiff / pip
        return points * this.pipValue
    }

    /**
     * Adds a callback to the calculation update subscribers' list.
     * @param callback - Called on every recomputation (quote/rate/equity tick).
     */
    public subscribeOnUpdate(callback: CallbackForMarginCalculationUpdate): void {
        this.onUpdateObserver.subscribe(callback)
    }

    /**
     * Removes a callback from the calculation update subscribers' list.
     * @param callback - Callback to remove.
     */
    public unsubscribeOnUpdate(callback: CallbackForMarginCalculationUpdate): void {
        this.onUpdateObserver.unsubscribe(callback)
    }

    /**
     * Recomputes the calculation and notifies subscribers.
     * @private
     */
    private update(): void {
        this.recompute()
        this.onUpdateObserver.notify(this)
    }

    /**
     * Recomputes margin and pip value from the current input snapshots.
     * @private
     */
    private recompute(): void {
        const pip = Math.pow(10, -this.pipScale)
        const count = this.count
        const leverage = this.instrument.calculateLeverageProfile(this.balance)

        const pipValueQuote = pip * count
        if (this.pipRate === null) {
            this.pipValue = pipValueQuote
        } else if (this.pipRate.ask === undefined) {
            this.pipValue = undefined
        } else {
            this.pipValue = pipValueQuote / this.pipRate.ask
        }

        if (this.instrument.marginInstrumentType === 'forex') {
            const marginBase = count / leverage
            if (this.marginRate === null) {
                this.margin = marginBase
            } else if (this.marginRate.bid === undefined) {
                this.margin = undefined
            } else {
                this.margin = marginBase * this.marginRate.bid
            }
        } else {
            const quotePrice = this.quotePriceByDirection()
            if (quotePrice === undefined) {
                this.margin = undefined
            } else {
                const marginQuote = (count / leverage) * quotePrice
                if (this.marginRate === null) {
                    this.margin = marginQuote
                } else if (this.marginRate.ask === undefined) {
                    this.margin = undefined
                } else {
                    this.margin = marginQuote / this.marginRate.ask
                }
            }
        }
    }

    /**
     * Selects the quote price used for margin per direction: ASK (buy), BID (sell), the pending price
     * (pending order) or the mid value (unknown direction).
     * @private
     */
    private quotePriceByDirection(): number | undefined {
        if (this.pendingPrice !== null) {
            return this.pendingPrice
        }
        if (this.direction === MarginDirection.Buy) {
            return this.currentQuote.ask
        }
        if (this.direction === MarginDirection.Sell) {
            return this.currentQuote.bid
        }
        return this.currentQuote.value
    }
}

/**
 * Callback for handle margin calculation update.
 */
export type CallbackForMarginCalculationUpdate = (marginCalculation: MarginCalculation) => void;

// Common classes

/**
 * Observable class.
 * @ignore
 * @internal
 */
class Observable<T> {
    observers: ((data: T) => void)[] = []

    subscribe(func: (data: T) => void) {
        this.observers.push(func)
    }

    unsubscribe(func: (data: T) => void) {
        this.observers = this.observers.filter((observer) => observer !== func)
    }

    notify(data: T) {
        this.observers.forEach((observer) => observer(data))
    }
}

/**
 * HttpApiClient class.
 * @ignore
 * @internal
 */
class HttpApiClient {
    private readonly apiUrl: string

    private isBrowser = typeof window !== 'undefined';

    constructor(apiUrl: string) {
        this.apiUrl = apiUrl
    }

    async doRequest<T>(request: HttpRequest<T>): Promise<T> {
        const url = new URL(`${this.apiUrl}${request.path()}`)

        if (request.method() === 'GET' && request.messageBody()) {
            Object.entries(request.messageBody()).forEach(([key, value]) => {
                if (Array.isArray(value)) {
                    value.forEach(item => url.searchParams.append(`${key}[]`, String(item)))
                } else {
                    url.searchParams.append(key, String(value))
                }
            })
        }

        const requestUrl = url.toString()
        const headers: any = {
            'Content-Type': 'application/json',
        }
        if (!this.isBrowser) {
            headers['User-Agent'] = 'quadcode-client-sdk-js/1.3.26'
        }
        const requestOptions = {
            method: request.method(),
            headers: headers,
            body: request.method() !== 'GET' ? JSON.stringify(request.messageBody()) : undefined
        }

        try {
            const response = await fetch(requestUrl, requestOptions)
            const data = await response.json()

            return request.createResponse(response.status, data)
        } catch (error) {
            console.error(`[HttpApiClient] Request failed:`, {
                url: requestUrl,
                method: request.method(),
                error: error instanceof Error ? error.message : 'Unknown error',
                stack: error instanceof Error ? error.stack : undefined
            })
            throw error
        }
    }
}

// WS API client

/**
 * WebSocket API client class.
 * @ignore
 * @internal
 */
class WsApiClient {
    public readonly currentTime: WsApiClientCurrentTime

    /**
     * API URL for WebSocket connection.
     */
    public readonly apiUrl: string
    private readonly onCurrentTimeChangedObserver: Observable<number> = new Observable<number>()
    private readonly onReconnectedObserver: Observable<void> = new Observable<void>()
    private readonly onDisconnectedObserver: Observable<void> = new Observable<void>()
    private readonly platformId: number
    private readonly authMethod: AuthMethod
    private isBrowser = typeof window !== 'undefined';

    private readonly initialReconnectTimeout: number = 100
    private readonly reconnectMultiplier: number = 2
    private readonly maxReconnectTimeout: number = 10000
    private reconnectTimeout: number = 100

    private disconnecting = false
    private reconnecting = false
    private connection: WebSocket | undefined
    private lastRequestId: number = 0
    private pendingRequests: Map<string, RequestMetaData> = new Map<string, RequestMetaData>()
    private subscriptions: Map<string, SubscriptionMetaData[]> = new Map<string, SubscriptionMetaData[]>()
    public onConnectionStateChanged: ((state: WsConnectionStateEnum) => void) | undefined
    private timeSyncInterval: NodeJS.Timeout | undefined
    private lastTimeSyncReceived: number = 0
    private reconnectTimeoutHandle: NodeJS.Timeout | undefined = undefined;
    private isClosing = false;
    private pendingDrainWaiters: Array<() => void> = [];

    private readonly maxConsecutiveReauthFailures: number = 5;
    private consecutiveReauthFailures: number = 0;
    private authenticationFailed = false;

    constructor(apiUrl: string, platformId: number, authMethod: AuthMethod) {
        this.currentTime = new WsApiClientCurrentTime(new Date().getTime())
        this.apiUrl = apiUrl
        this.platformId = platformId
        this.authMethod = authMethod
    }

    private startTimeSyncMonitoring(): void {
        this.stopTimeSyncMonitoring()
        this.lastTimeSyncReceived = Date.now()
        this.timeSyncInterval = setInterval(() => {
            if (Date.now() - this.lastTimeSyncReceived > 60000 && !this.reconnecting) {
                this.forceCloseConnection()
                this.reconnect()
            }
        }, 10000)
    }

    private stopTimeSyncMonitoring(): void {
        if (this.timeSyncInterval) {
            clearInterval(this.timeSyncInterval)
            this.timeSyncInterval = undefined
        }
    }

    public subscribeOnWsCurrentTime(callback: (currentTime: Date) => void): void {
        this.onCurrentTimeChangedObserver.subscribe((time) => callback(new Date(time)))
    }

    public unsubscribeOnWsCurrentTime(callback: (currentTime: Date) => void): void {
        this.onCurrentTimeChangedObserver.unsubscribe((time) => callback(new Date(time)))
    }

    private updateCurrentTime(time: number): void {
        this.currentTime.unixMilliTime = time
        this.onCurrentTimeChangedObserver.notify(time)
    }

    async connect(): Promise<void> {
        if (this.connection !== undefined || this.disconnecting) {
            return
        }

        return new Promise((resolve, reject) => {
            try {
                if (!this.isBrowser) {
                    this.connection = new WebSocket(this.apiUrl, undefined, {
                        headers: {
                            'cookie': `platform=${this.platformId}`,
                            'user-agent': 'quadcode-client-sdk-js/1.3.26'
                        }
                    });
                } else {
                    document.cookie = `platform=${this.platformId};`;
                    this.connection = new WebSocket(this.apiUrl);
                }
                this.connection!.onerror = (err) => {
                    this.forceCloseConnection()
                    return reject(err);
                }
            } catch (err) {
                return reject(err);
            }

            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-expect-error ignore
            this.connection!.onmessage = ({data}: { data: string }) => {
                const frame: {
                    request_id: string
                    name: string
                    msg: any
                    microserviceName: string
                    status: number
                } = JSON.parse(data)
                if (frame.request_id) {
                    if (this.pendingRequests.has(frame.request_id)) {
                        const requestMetaData = this.pendingRequests.get(frame.request_id)!
                        if (frame.status >= 4000) {
                            this.finalizeRequest(frame.request_id)
                            requestMetaData.reject(this.createRequestError(frame.status, frame.msg, requestMetaData.request))
                            return
                        }

                        if (frame.name === 'result' && !requestMetaData.request.resultOnly()) {
                            const result = new Result(frame.msg)
                            if (!result.success) {
                                this.finalizeRequest(frame.request_id);
                                requestMetaData.reject(`request result is not successful`)
                            }
                            return
                        }
                        try {
                            const response = requestMetaData.request.createResponse(frame.msg)
                            requestMetaData.resolve(response)
                        } catch (e) {
                            requestMetaData.reject(e)
                        } finally {
                            this.finalizeRequest(frame.request_id)
                        }
                    }
                } else if (frame.microserviceName && frame.name) {
                    const subscriptionKey = `${frame.microserviceName},${frame.name}`
                    if (this.subscriptions.has(subscriptionKey)) {
                        const subscriptions = this.subscriptions.get(subscriptionKey)!
                        for (const index in subscriptions) {
                            const subscriptionMetaData = subscriptions[index]
                            subscriptionMetaData.callback(subscriptionMetaData.request.createEvent(frame.msg))
                        }
                    }
                } else if (frame.name && frame.name === 'timeSync') {
                    this.lastTimeSyncReceived = Date.now()
                    this.updateCurrentTime(frame.msg)
                    return
                } else if (frame.name && frame.name === 'authenticated' && frame.msg === false) {
                    for (const [requestId, requestMetaData] of this.pendingRequests) {
                        if (requestMetaData.request instanceof Authenticate) {
                            requestMetaData.resolve(new Authenticated(false))
                            this.finalizeRequest(requestId)
                        }
                    }
                }
            }

            this.connection!.onopen = async () => {
                try {
                    const isSuccessful = await this.authMethod.authenticateWsApiClient(this)
                    if (!isSuccessful) {
                        this.cleanUpFailedConnection()
                        return reject(new AuthenticationFailedError())
                    }

                    const setOptionsResponse = await this.doRequest<Result>(new SetOptions(true))
                    if (!setOptionsResponse.success) {
                        this.cleanUpFailedConnection()
                        return reject(new Error('setOptions operation is failed'))
                    }

                    // BEGIN_EXCLUDE
                    try {
                        const response = await this.doRequest<FeaturesV2>(new CallGetFeaturesV2());
                        for (const feature of response.features) {
                            if (feature.name === 'client-sdk' && feature.status === 'disabled') {
                                this.cleanUpFailedConnection()
                                return reject(new Error('platform does not support'))
                            }
                        }
                    } catch (error) {
                        // it's okay
                    }
                    // END_EXCLUDE

                    this.connection!.onclose = () => {
                        this.forceCloseConnection()
                        this.reconnect()
                    }

                    this.connection!.onerror = () => {
                        this.forceCloseConnection()
                        this.reconnect()
                    }

                    this.startTimeSyncMonitoring()
                    this.onConnectionStateChanged?.(WsConnectionStateEnum.Connected)

                    return resolve()
                } catch (e) {
                    // Subscriptions are intentionally kept so they can be restored
                    // by resubscribeAll() after a successful reconnect attempt.
                    this.cleanUpFailedConnection()
                    return reject(e)
                }
            }
        })
    }

    private cleanUpFailedConnection() {
        this.stopTimeSyncMonitoring()
        this.forceCloseConnection()
    }

    private createRequestError(status: number, details: any, request: Request<any>): Error {
        if (request.createError) {
            return request.createError(status, details);
        }

        return new Error(`request is failed with status ${status} and message: ${details?.message}`);
    }

    public async disconnectGracefully(timeoutMs = 5000): Promise<void> {
        if (this.disconnecting) return;

        this.disconnecting = true;
        this.isClosing = true;

        this.stopTimeSyncMonitoring();

        if (this.reconnectTimeoutHandle) {
            clearTimeout(this.reconnectTimeoutHandle);
            this.reconnectTimeoutHandle = undefined;
        }

        this.reconnecting = false;

        const drained = await this.waitForPendingRequestsEmpty(timeoutMs);

        if (!drained && this.pendingRequests.size > 0) {
            this.rejectAllPendingRequests(new Error('WebSocket disconnected (graceful timeout)'));
        }

        this.forceCloseConnection();

        this.subscriptions.clear();
        this.lastRequestId = 0;

        this.onConnectionStateChanged?.(WsConnectionStateEnum.Disconnected);
    }

    private notifyPendingDrainIfNeeded() {
        if (this.pendingRequests.size === 0 && this.pendingDrainWaiters.length > 0) {
            const waiters = this.pendingDrainWaiters;
            this.pendingDrainWaiters = [];
            waiters.forEach((w) => w());
        }
    }

    private waitForPendingRequestsEmpty(timeoutMs: number): Promise<boolean> {
        if (this.pendingRequests.size === 0) return Promise.resolve(true);

        return new Promise<boolean>((resolve) => {
            const onDrained = () => {
                clearTimeout(timer);
                resolve(true);
            };

            const timer = setTimeout(() => {
                const idx = this.pendingDrainWaiters.indexOf(onDrained);
                if (idx >= 0) this.pendingDrainWaiters.splice(idx, 1);
                resolve(false);
            }, timeoutMs);

            this.pendingDrainWaiters.push(onDrained);
        });
    }

    disconnect() {
        this.disconnecting = true;

        this.clear()
        this.onConnectionStateChanged?.(WsConnectionStateEnum.Disconnected);
    }

    clear() {
        if (this.reconnectTimeoutHandle) {
            clearTimeout(this.reconnectTimeoutHandle);
            this.reconnectTimeoutHandle = undefined;
        }

        this.stopTimeSyncMonitoring();
        this.forceCloseConnection();
        this.reconnecting = false;
        this.lastRequestId = 0;
        this.subscriptions.clear();
    }

    private forceCloseConnection() {
        if (this.connection) {
            try {
                if (!this.isBrowser) {
                    (this.connection as any).terminate();
                } else {
                    this.connection.close();
                }
            } finally {
                this.connection = undefined;
                this.rejectAllPendingRequests(new Error('WebSocket connection closed unexpectedly'));
            }
        }
    }


    /**
     * Registers a callback invoked after the connection has been re-established and re-authenticated.
     * @param callback - Callback function.
     */
    subscribeOnReconnected(callback: () => void): void {
        this.onReconnectedObserver.subscribe(callback)
    }

    /**
     * Removes a callback registered with {@link subscribeOnReconnected}.
     * @param callback - Callback function.
     */
    unsubscribeOnReconnected(callback: () => void): void {
        this.onReconnectedObserver.unsubscribe(callback)
    }

    /**
     * Registers a callback invoked as soon as the connection is lost and a reconnect starts.
     * @param callback - Callback function.
     */
    subscribeOnDisconnected(callback: () => void): void {
        this.onDisconnectedObserver.subscribe(callback)
    }

    /**
     * Removes a callback registered with {@link subscribeOnDisconnected}.
     * @param callback - Callback function.
     */
    unsubscribeOnDisconnected(callback: () => void): void {
        this.onDisconnectedObserver.unsubscribe(callback)
    }

    private notifyObservers(observable: Observable<void>): void {
        for (const observer of observable.observers) {
            try {
                observer()
            } catch {
                // A failing observer must not break the reconnect flow.
            }
        }
    }

    reconnect() {
        if (this.disconnecting || this.reconnecting || this.authenticationFailed) {
            return;
        }

        this.reconnecting = true;
        this.consecutiveReauthFailures = 0;
        this.notifyObservers(this.onDisconnectedObserver);
        this.onConnectionStateChanged?.(WsConnectionStateEnum.Disconnected)

        const attemptReconnect = async () => {
            if (this.disconnecting) {
                this.reconnecting = false;
                return;
            }

            this.connect().then(() => {
                // Restore subscriptions first (frames are ordered), then let facades re-read their data:
                // the new session may belong to another trading group.
                this.resubscribeAll().catch(() => {
                    // A rejected subscription must not surface as an unhandled rejection on every reconnect.
                });
                this.notifyObservers(this.onReconnectedObserver);
                this.reconnectTimeout = this.initialReconnectTimeout;
                this.reconnecting = false;
            }).catch((err) => {
                if (err instanceof AuthenticationFailedError) {
                    this.consecutiveReauthFailures += 1;
                    if (this.consecutiveReauthFailures >= this.maxConsecutiveReauthFailures) {
                        this.terminateOnAuthenticationFailure();
                        return;
                    }
                } else {
                    this.consecutiveReauthFailures = 0;
                }

                this.reconnectTimeout = Math.min(this.reconnectTimeout * this.reconnectMultiplier, this.maxReconnectTimeout) + this.getJitter();
                this.reconnectTimeoutHandle = setTimeout(attemptReconnect, this.reconnectTimeout);
            })
        };

        this.reconnectTimeoutHandle = setTimeout(attemptReconnect, this.reconnectTimeout);
    }

    private terminateOnAuthenticationFailure() {
        this.authenticationFailed = true;
        this.reconnecting = false;

        if (this.reconnectTimeoutHandle) {
            clearTimeout(this.reconnectTimeoutHandle);
            this.reconnectTimeoutHandle = undefined;
        }

        this.stopTimeSyncMonitoring();
        this.forceCloseConnection();
        this.onConnectionStateChanged?.(WsConnectionStateEnum.AuthenticationFailed);
    }

    getJitter() {
        return Math.floor(Math.random() * 1000);
    }

    private finalizeRequest(requestId: string) {
        this.pendingRequests.delete(requestId);
        this.notifyPendingDrainIfNeeded();
    }

    doRequest<T>(request: Request<T>): Promise<T> {
        if (this.authenticationFailed) {
            return Promise.reject(new AuthenticationFailedError(
                'WebSocket client is terminated: re-authentication failed; session credentials are no longer accepted. Create a new ClientSdk instance with fresh credentials.'
            ));
        }

        if (this.isClosing || this.disconnecting) {
            return Promise.reject(new Error('WebSocket is closing; new requests are rejected'));
        }

        const requestId = (++this.lastRequestId).toString()

        if (!this.connection || this.connection.readyState !== WebSocket.OPEN) {
            return Promise.reject(new Error('WebSocket connection is not open'));
        }

        this.connection!.send(JSON.stringify({
            name: request.messageName(),
            request_id: requestId,
            msg: request.messageBody()
        }))

        return new Promise<T>((resolve, reject) => {
            this.pendingRequests.set(requestId, new RequestMetaData(request, resolve, reject))
        })
    }

    private rejectAllPendingRequests(reason: Error) {
        for (const [, meta] of this.pendingRequests) {
            meta.reject(reason);
        }
        this.pendingRequests.clear();
    }

    resubscribeAll(): Promise<Result[]> {
        return new Promise((resolve, reject) => {
            const promises: Promise<Result>[] = [];
            if (this.subscriptions.size > 0) {
                for (const [, value] of this.subscriptions) {
                    for (const index in value) {
                        const subscriptionMetaData = value[index]
                        promises.push(this.doRequest<Result>(new SubscribeMessage(subscriptionMetaData.request.messageBody())))
                    }
                }
            }

            Promise.all(promises).then(resolve).catch(reject)
        })
    }

    subscribe<T>(request: SubscribeRequest<T>, callback: (event: T) => void) {
        return new Promise((resolve, reject) => {
            const subscriptionKey = `${request.eventMicroserviceName()},${request.eventName()}`
            if (!this.subscriptions.has(subscriptionKey)) {
                this.subscriptions.set(subscriptionKey, [])
            }
            this.subscriptions.get(subscriptionKey)!.push(new SubscriptionMetaData(request, callback))

            this.doRequest<Result>(new SubscribeMessage(request.messageBody())).then(resolve).catch(reject)
        })
    }

    unsubscribe<T>(request: SubscribeRequest<T>) {
        return new Promise((resolve, reject) => {
            const subscriptionKey = `${request.eventMicroserviceName()},${request.eventName()}`
            if (this.subscriptions.has(subscriptionKey)) {
                const subscriptions = this.subscriptions.get(subscriptionKey)!
                for (const index in subscriptions) {
                    const subscriptionMetaData = subscriptions[index]
                    if (subscriptionMetaData.request === request) {
                        subscriptions.splice(parseInt(index), 1)
                        break
                    }
                }
            }

            this.doRequest<Result>(new UnsubscribeMessage(request.messageBody())).then(resolve).catch(reject)
        })
    }
}

class WsApiClientCurrentTime {
    constructor(public unixMilliTime: number) {
    }
}

class RequestMetaData {
    constructor(public readonly request: Request<any>, public readonly resolve: any, public readonly reject: any) {
    }
}

class SubscriptionMetaData {
    constructor(public readonly request: SubscribeRequest<any>, public readonly callback: (event: any) => void) {
    }
}

interface Request<ResponseType> {
    messageName(): string

    messageBody(): any

    resultOnly(): boolean

    createResponse(data: any): ResponseType

    createError?(status: number, data: any): Error
}

interface HttpRequest<ResponseType> {
    method(): string

    path(): string

    messageBody(): any

    createResponse(status: number, data: any): ResponseType
}

interface SubscribeRequest<EventType> {
    messageName(): string

    messageBody(): any

    eventMicroserviceName(): string

    eventName(): string

    createEvent(data: any): EventType
}

// DTO classes

// Inbound messages

class Authenticated {
    isSuccessful: boolean

    constructor(isSuccessful: boolean) {
        this.isSuccessful = isSuccessful
    }
}

class HttpResponse<ResponseDataType> {
    status: number
    data: ResponseDataType

    constructor(status: number, data: ResponseDataType) {
        this.status = status
        this.data = data
    }
}

class HttpLoginResponse {
    code: string
    ssid: string

    constructor(data: { code: string, ssid: string }) {
        this.code = data.code
        this.ssid = data.ssid
    }
}

class Result {
    success: boolean
    reason: string

    constructor(data: { success: boolean, reason: string }) {
        this.success = data.success
        this.reason = data.reason
    }
}

class BinaryOptionsOptionV1 {
    id: number
    activeId: number
    direction: string
    expired: number
    price: number
    profitIncome: number
    timeRate: number
    type: string
    value: number

    constructor(data: {
        id: number
        act: number
        direction: string
        exp: number
        price: number
        profit_income: number
        time_rate: number
        type: string
        value: number
    }) {
        this.id = data.id
        this.activeId = data.act
        this.direction = data.direction
        this.expired = data.exp
        this.price = data.price
        this.profitIncome = data.profit_income
        this.timeRate = data.time_rate
        this.type = data.type
        this.value = data.value
    }
}

class CoreProfileV1 {
    userId: number
    firstName: string
    lastName: string
    email: string

    constructor(data: {
        result: {
            user_id: number
            first_name: string
            last_name: string
            email: string
        }
    }) {
        this.userId = data.result.user_id
        this.firstName = data.result.first_name
        this.lastName = data.result.last_name
        this.email = data.result.email
    }
}

class DigitalOptionInstrumentsInstrumentGeneratedV3 {
    assetId: number
    data: DigitalOptionInstrumentsInstrumentGeneratedV3DataItem[] = []
    deadtime: number
    expiration: number
    index: number
    instrumentType: string
    period: number

    constructor(msg: any) {
        this.assetId = msg.asset_id
        for (const index in msg.data) {
            this.data.push(new DigitalOptionInstrumentsInstrumentGeneratedV3DataItem(msg.data[index]))
        }
        this.deadtime = msg.deadtime
        this.expiration = msg.expiration
        this.index = msg.index
        this.instrumentType = msg.instrument_type
        this.period = msg.period
    }
}

class DigitalOptionInstrumentsInstrumentGeneratedV3DataItem {
    direction: string
    strike: string
    symbol: string

    constructor(msg: any) {
        this.direction = msg.direction
        this.strike = msg.strike
        this.symbol = msg.symbol
    }
}

class DigitalOptionInstrumentsInstrumentsV3 {
    instruments: DigitalOptionInstrumentsInstrumentsV3Instrument[] = []

    constructor(data: any) {
        for (const index in data.instruments) {
            const instrument = data.instruments[index]
            this.instruments.push(new DigitalOptionInstrumentsInstrumentsV3Instrument(instrument))
        }
    }
}

class DigitalOptionInstrumentsInstrumentsV3Instrument {
    assetId: number
    data: DigitalOptionInstrumentsInstrumentsV3InstrumentDataItem[] = []
    deadtime: number
    expiration: number
    index: number
    instrumentType: string
    period: number

    constructor(msg: any) {
        this.assetId = msg.asset_id
        for (const index in msg.data) {
            this.data.push(new DigitalOptionInstrumentsInstrumentsV3InstrumentDataItem(msg.data[index]))
        }
        this.deadtime = msg.deadtime
        this.expiration = msg.expiration
        this.index = msg.index
        this.instrumentType = msg.instrument_type
        this.period = msg.period
    }
}

class DigitalOptionInstrumentsInstrumentsV3InstrumentDataItem {
    direction: string
    strike: string
    symbol: string

    constructor(msg: any) {
        this.direction = msg.direction
        this.strike = msg.strike
        this.symbol = msg.symbol
    }
}

class DigitalOptionInstrumentsUnderlyingListChangedV3 {
    type: string
    underlying: DigitalOptionInstrumentsUnderlyingListChangedV3Underlying[] = []

    constructor(data: {
        type: string
        underlying: {
            active_id: number
            is_suspended: boolean
            name: string
            schedule: {
                open: number,
                close: number,
            }[]
        }[]
    }) {
        this.type = data.type
        for (const index in data.underlying) {
            const underlying = data.underlying[index]
            this.underlying.push(new DigitalOptionInstrumentsUnderlyingListChangedV3Underlying(
                underlying.active_id,
                underlying.is_suspended,
                underlying.name,
                underlying.schedule,
            ))
        }
    }
}

class DigitalOptionInstrumentsUnderlyingListChangedV3Underlying {
    constructor(
        public activeId: number,
        public isSuspended: boolean,
        public name: string,
        public schedule: {
            open: number,
            close: number,
        }[],
    ) {
    }
}

class DigitalOptionInstrumentsUnderlyingListV3 {
    type: string
    underlying: DigitalOptionInstrumentsUnderlyingListV3Underlying[] = []

    constructor(data: {
        type: string
        underlying: {
            active_id: number
            is_suspended: boolean
            name: string
            schedule: {
                open: number,
                close: number,
            }[]
        }[]
    }) {
        this.type = data.type
        for (const index in data.underlying) {
            const underlying = data.underlying[index]
            this.underlying.push(new DigitalOptionInstrumentsUnderlyingListV3Underlying(
                underlying.active_id,
                underlying.is_suspended,
                underlying.name,
                underlying.schedule,
            ))
        }
    }
}

class DigitalOptionInstrumentsUnderlyingListV3Underlying {
    constructor(
        public activeId: number,
        public isSuspended: boolean,
        public name: string,
        public schedule: {
            open: number,
            close: number,
        }[],
    ) {
    }
}

class DigitalOptionPlacedV3 {
    id: number

    constructor(data: any) {
        this.id = data.id
    }
}

class MarginOrderPlacedV1 {
    id: number

    constructor(data: any) {
        this.id = data.id
    }
}

class InitializationDataV3 {
    binaryActives: InitializationDataV3BinaryActive[] = []
    blitzActives: InitializationDataV3BlitzActive[] = []
    turboActives: InitializationDataV3TurboActive[] = []

    constructor(msg: {
        binary: {
            actives: any
        }
        blitz: {
            actives: any
        }
        turbo: {
            actives: any
        }
    }) {
        for (const index in msg.binary.actives) {
            this.binaryActives.push(new InitializationDataV3BinaryActive(msg.binary.actives[index]))
        }
        for (const index in msg.blitz.actives) {
            this.blitzActives.push(new InitializationDataV3BlitzActive(msg.blitz.actives[index]))
        }
        for (const index in msg.turbo.actives) {
            this.turboActives.push(new InitializationDataV3TurboActive(msg.turbo.actives[index]))
        }
    }
}

class InitializationDataV3BlitzActive {
    id: number
    name: string
    ticker: string
    isSuspended: boolean
    expirationTimes: number[]
    profitCommission: number
    schedule: number[][] = []

    constructor(data: {
        id: number
        name: string
        ticker: string
        is_suspended: boolean
        option: {
            expiration_times: number[]
            profit: {
                commission: number
            }
        }
        schedule: number[][]
    }) {
        this.id = data.id
        this.name = data.name
        this.ticker = data.ticker
        this.isSuspended = data.is_suspended
        this.expirationTimes = data.option.expiration_times
        this.profitCommission = data.option.profit.commission
        this.schedule = data.schedule
    }
}

class InitializationDataV3TurboActive {
    id: number
    name: string
    buybackDeadtime: number
    deadtime: number
    ticker: string
    isBuyback: boolean
    isSuspended: boolean
    optionCount: number
    expirationTimes: number[]
    profitCommission: number
    schedule: number[][] = []

    constructor(data: {
        id: number
        name: string
        buyback_deadtime: number
        deadtime: number
        ticker: string
        is_buyback: boolean
        is_suspended: boolean
        option: {
            count: number
            expiration_times: number[]
            profit: {
                commission: number
            }
        }
        schedule: number[][]
    }) {
        this.id = data.id
        this.name = data.name
        this.buybackDeadtime = data.buyback_deadtime
        this.deadtime = data.deadtime
        this.ticker = data.ticker
        this.schedule = data.schedule
        this.isBuyback = data.is_buyback
        this.isSuspended = data.is_suspended
        this.optionCount = data.option.count
        this.expirationTimes = data.option.expiration_times
        this.profitCommission = data.option.profit.commission
    }
}

class InitializationDataV3BinaryActive {
    id: number
    name: string
    buybackDeadtime: number
    deadtime: number
    ticker: string
    isBuyback: boolean
    isSuspended: boolean
    optionCount: number
    optionSpecial: InitializationDataV3BinaryActiveSpecialInstrument[] = []
    expirationTimes: number[]
    profitCommission: number
    schedule: number[][] = []

    constructor(data: {
        id: number
        name: string
        buyback_deadtime: number
        deadtime: number
        ticker: string
        is_buyback: boolean
        is_suspended: boolean
        option: {
            count: number
            expiration_times: number[]
            profit: {
                commission: number
            }
            special: any
        }
        schedule: number[][]
    }) {
        this.id = data.id
        this.name = data.name
        this.buybackDeadtime = data.buyback_deadtime
        this.deadtime = data.deadtime
        this.ticker = data.ticker
        this.isBuyback = data.is_buyback
        this.isSuspended = data.is_suspended
        this.optionCount = data.option.count
        this.expirationTimes = data.option.expiration_times
        this.profitCommission = data.option.profit.commission
        this.schedule = data.schedule

        for (const expiredAt in data.option.special) {
            this.optionSpecial.push(new InitializationDataV3BinaryActiveSpecialInstrument(parseInt(expiredAt), data.option.special[expiredAt]))
        }
    }
}

class InitializationDataV3BinaryActiveSpecialInstrument {
    title: string
    enabled: boolean
    expiredAt: number

    constructor(expiredAt: number, msg: any) {
        this.title = msg.title
        this.enabled = msg.enabled
        this.expiredAt = expiredAt
    }
}

class BalancesBalanceChangedV1 {
    id: number
    type: number
    amount: number
    bonusAmount: number
    currency: string
    userId: number

    constructor(data: {
        current_balance: {
            id: number
            type: number
            amount: number
            bonus_amount: number
            currency: string
        },
        user_id: number
    }) {
        this.id = data.current_balance.id
        this.type = data.current_balance.type
        this.amount = data.current_balance.amount
        this.bonusAmount = data.current_balance.bonus_amount
        this.currency = data.current_balance.currency
        this.userId = data.user_id
    }
}

class DigitalOptionClientPriceGeneratedV1 {
    instrumentIndex: number
    assetId: number
    digitalOptionTradingGroupId: string
    quoteTime: number
    prices: DigitalOptionClientPriceGeneratedV1Price[] = []

    constructor(data: {
        instrument_index: number
        asset_id: number
        digital_option_trading_group_id: string
        quote_time: number
        prices: {
            strike: string
            call: {
                symbol: string
                ask?: number
                bid?: number
            },
            put: {
                symbol: string
                ask?: number
                bid?: number
            }
        }[]
    }) {
        this.instrumentIndex = data.instrument_index
        this.assetId = data.asset_id
        this.digitalOptionTradingGroupId = data.digital_option_trading_group_id
        this.quoteTime = data.quote_time
        for (const index in data.prices) {
            this.prices.push(new DigitalOptionClientPriceGeneratedV1Price(data.prices[index]))
        }
    }
}

class DigitalOptionClientPriceGeneratedV1Price {
    strike: string
    call: DigitalOptionClientPriceGeneratedV1CallOrPutPrice
    put: DigitalOptionClientPriceGeneratedV1CallOrPutPrice

    constructor(data: {
        strike: string
        call: {
            symbol: string
            ask?: number
            bid?: number
        },
        put: {
            symbol: string
            ask?: number
            bid?: number
        }
    }) {
        this.strike = data.strike
        this.call = new DigitalOptionClientPriceGeneratedV1CallOrPutPrice(data.call)
        this.put = new DigitalOptionClientPriceGeneratedV1CallOrPutPrice(data.put)
    }
}

class DigitalOptionClientPriceGeneratedV1CallOrPutPrice {
    symbol: string
    ask?: number
    bid?: number

    constructor(data: {
        symbol: string
        ask?: number
        bid?: number
    }) {
        this.symbol = data.symbol
        this.ask = data.ask
        this.bid = data.bid
    }
}

class BalancesAvailableBalancesV1 {
    items: BalancesAvailableBalancesV1Balance[] = []

    constructor(balances: any) {
        for (const index in balances) {
            this.items.push(new BalancesAvailableBalancesV1Balance(balances[index]))
        }
    }
}

class BalancesAvailableBalancesV1Balance {
    id: number
    type: number
    amount: number
    bonusAmount: number
    currency: string
    userId: number
    isMargin: boolean

    constructor(data: {
        id: number
        type: number
        amount: number
        bonus_amount: number
        currency: string
        user_id: number
        is_marginal: boolean
    }) {
        this.id = data.id
        this.type = data.type
        this.amount = data.amount
        this.bonusAmount = data.bonus_amount
        this.currency = data.currency
        this.userId = data.user_id
        this.isMargin = data.is_marginal
    }
}

class PortfolioPositionChangedV3 {
    activeId: number
    closeProfit: number | undefined
    closeQuote: number | undefined
    closeReason: string | undefined
    closeTime: number | undefined
    expectedProfit: number
    externalId: number
    internalId: string
    instrumentType: string
    invest: number
    openQuote: number
    openTime: number
    pnl: number
    pnlRealized: number
    quoteTimestamp: number | undefined
    status: string
    userId: number
    userBalanceId: number
    version: number
    direction: string | undefined
    expirationTime: number | undefined
    orderIds: number[]

    constructor(data: {
        active_id: number
        close_profit: number | undefined
        close_quote: number | undefined
        close_reason: string | undefined
        close_time: number | undefined
        expected_profit: number
        instrument_type: string
        source: string
        external_id: number
        id: string
        invest: number
        open_quote: number
        open_time: number
        pnl: number
        pnl_realized: number
        quote_timestamp: number | undefined
        status: string
        user_id: number
        user_balance_id: number
        version: number
        raw_event: PositionsRawEvent | undefined
    }) {
        this.activeId = data.active_id
        this.closeProfit = data.close_profit
        this.closeQuote = data.close_quote
        this.closeReason = data.close_reason
        this.closeTime = data.close_time
        this.expectedProfit = data.expected_profit
        this.instrumentType = data.instrument_type
        this.externalId = data.external_id
        this.internalId = data.id
        this.invest = data.invest
        this.openQuote = data.open_quote
        this.openTime = data.open_time
        this.pnl = data.pnl
        this.pnlRealized = data.pnl_realized
        this.quoteTimestamp = data.quote_timestamp
        this.status = data.status
        this.userId = data.user_id
        this.userBalanceId = data.user_balance_id
        this.version = data.version

        if (data.raw_event) {
            let order_ids: number[] | undefined
            switch (data.instrument_type) {
                case InstrumentType.BinaryOption:
                case InstrumentType.TurboOption:
                case InstrumentType.BlitzOption:
                    order_ids = data.raw_event.binary_options_option_changed1!.order_ids
                    this.direction = data.raw_event.binary_options_option_changed1!.direction
                    if (data.raw_event.binary_options_option_changed1!.expiration_time) {
                        this.expirationTime = data.raw_event.binary_options_option_changed1!.expiration_time * 1000
                    }
                    break;
                case InstrumentType.DigitalOption:
                    order_ids = data.raw_event.digital_options_position_changed1!.order_ids
                    this.direction = data.raw_event.digital_options_position_changed1!.instrument_dir
                    if (data.raw_event.digital_options_position_changed1!.instrument_expiration) {
                        this.expirationTime = data.raw_event.digital_options_position_changed1!.instrument_expiration
                    }
                    break;
                case InstrumentType.MarginCfd:
                    order_ids = data.raw_event.marginal_cfd_position_changed1!.order_ids
                    break;
                case InstrumentType.MarginForex:
                    order_ids = data.raw_event.marginal_forex_position_changed1!.order_ids
                    break;
                case InstrumentType.MarginCrypto:
                    order_ids = data.raw_event.marginal_crypto_position_changed1!.order_ids
                    break
            }

            if (order_ids) {
                this.orderIds = order_ids
            } else {
                this.orderIds = [data.external_id]
            }
        } else {
            this.orderIds = [data.external_id]
        }
    }
}

class PortfolioPositionsHistoryV2 {
    limit: number
    positions: PortfolioPositionsHistoryV2Position[] = []

    constructor(data: any) {
        this.limit = data.limit

        for (const index in data.positions) {
            this.positions.push(new PortfolioPositionsHistoryV2Position(data.positions[index]))
        }
    }
}

class PortfolioPositionsHistoryV2Position {
    externalId: number
    internalId: string
    userId: number
    userBalanceId: number
    activeId: number
    instrumentType: string
    status: string
    openQuote: number
    openTime: number
    invest: number
    closeProfit: number | undefined
    closeQuote: number | undefined
    closeReason: string | undefined
    closeTime: number | undefined
    pnl: number
    pnlRealized: number
    pnlNet: number
    orderIds: number[]
    direction: string | undefined

    constructor(data: {
        active_id: number
        close_profit: number | undefined
        close_quote: number | undefined
        close_reason: string | undefined
        close_time: number | undefined
        expected_profit: number
        instrument_type: string
        source: string
        external_id: number
        id: string
        invest: number
        open_quote: number
        open_time: number
        pnl: number
        pnl_realized: number
        pnl_net: number
        quote_timestamp: number | undefined
        status: string
        user_id: number
        user_balance_id: number
        version: number
        raw_event: PositionsRawEvent | undefined
    }) {
        this.activeId = data.active_id
        this.closeProfit = data.close_profit
        this.closeQuote = data.close_quote
        this.closeReason = data.close_reason
        this.closeTime = data.close_time
        this.externalId = data.external_id
        this.internalId = data.id
        this.instrumentType = data.instrument_type
        this.invest = data.invest
        this.openQuote = data.open_quote
        this.openTime = data.open_time
        this.pnl = data.pnl
        this.pnlRealized = data.pnl_realized
        this.pnlNet = data.pnl_net
        this.status = data.status
        this.userId = data.user_id
        this.userBalanceId = data.user_balance_id

        if (data.raw_event) {
            let order_ids: number[] | undefined
            switch (data.instrument_type) {
                case InstrumentType.BinaryOption:
                case InstrumentType.TurboOption:
                case InstrumentType.BlitzOption:
                    order_ids = data.raw_event.binary_options_option_changed1!.order_ids
                    this.direction = data.raw_event.binary_options_option_changed1!.direction
                    break;
                case InstrumentType.DigitalOption:
                    order_ids = data.raw_event.digital_options_position_changed1!.order_ids
                    this.direction = data.raw_event.digital_options_position_changed1!.instrument_dir
                    break;
                case InstrumentType.MarginCfd:
                    order_ids = data.raw_event.marginal_cfd_position_changed1!.order_ids
                    break;
                case InstrumentType.MarginForex:
                    order_ids = data.raw_event.marginal_forex_position_changed1!.order_ids
                    break;
                case InstrumentType.MarginCrypto:
                    order_ids = data.raw_event.marginal_crypto_position_changed1!.order_ids
                    break
            }

            if (order_ids) {
                this.orderIds = order_ids
            } else {
                this.orderIds = [data.external_id]
            }
        } else {
            this.orderIds = [data.external_id]
        }
    }
}

class PortfolioPositionsV4 {
    limit: number
    positions: PortfolioPositionsV4Position[] = []
    total: number

    constructor(data: any) {
        this.limit = data.limit
        this.total = data.total

        for (const index in data.positions) {
            this.positions.push(new PortfolioPositionsV4Position(data.positions[index]))
        }
    }
}

class PortfolioPositionsStateV1 {
    positions: PortfolioPositionsStateV1Position[] = []
    expiresIn: number
    userId: number
    subscriptionId: number

    constructor(data: {
        positions: any[],
        expires_in: number,
        user_id: number,
        subscription_id: number
    }) {
        this.expiresIn = data.expires_in
        this.userId = data.user_id
        this.subscriptionId = data.subscription_id
        for (const index in data.positions) {
            this.positions.push(new PortfolioPositionsStateV1Position(data.positions[index]))
        }
    }
}

class PortfolioPositionsStateV1Position {
    internalId: string
    instrumentType: string
    sellProfit: number
    margin: number
    currentPrice: number
    quoteTimestamp: number | undefined
    pnl: number
    pnlNet: number
    openPrice: number
    expectedProfit: number
    currencyConversion: number

    constructor(data: {
        id: string
        instrument_type: string
        sell_profit: number
        margin: number
        current_price: number
        quote_timestamp: number | undefined
        pnl: number
        pnl_net: number
        open_price: number
        expected_profit: number
        currency_conversion: number
    }) {
        this.internalId = data.id
        this.instrumentType = data.instrument_type
        this.sellProfit = data.sell_profit
        this.margin = data.margin
        this.currentPrice = data.current_price
        this.quoteTimestamp = data.quote_timestamp
        this.pnl = data.pnl
        this.pnlNet = data.pnl_net
        this.openPrice = data.open_price
        this.expectedProfit = data.expected_profit
        this.currencyConversion = data.currency_conversion
    }
}

class PortfolioPositionsV4Position {
    activeId: number
    expectedProfit: number
    externalId: number
    internalId: string
    instrumentType: string
    invest: number
    openQuote: number
    openTime: number
    pnl: number
    quoteTimestamp: number | undefined
    status: string
    userId: number
    userBalanceId: number
    orderIds: number[]
    expirationTime: number | undefined
    direction: string | undefined

    constructor(data: {
        active_id: number
        expected_profit: number
        external_id: number
        id: string
        instrument_type: string
        source: string
        invest: number
        open_quote: number
        open_time: number
        pnl: number
        quote_timestamp: number | undefined
        status: string
        user_id: number
        user_balance_id: number
        raw_event: PositionsRawEvent | undefined
    }) {
        this.activeId = data.active_id
        this.expectedProfit = data.expected_profit
        this.externalId = data.external_id
        this.internalId = data.id
        this.instrumentType = data.instrument_type
        this.invest = data.invest
        this.openQuote = data.open_quote
        this.openTime = data.open_time
        this.pnl = data.pnl
        this.quoteTimestamp = data.quote_timestamp
        this.status = data.status
        this.userId = data.user_id
        this.userBalanceId = data.user_balance_id

        if (data.raw_event) {
            let order_ids: number[] | undefined
            switch (data.instrument_type) {
                case InstrumentType.BinaryOption:
                case InstrumentType.TurboOption:
                case InstrumentType.BlitzOption:
                    order_ids = data.raw_event.binary_options_option_changed1!.order_ids
                    this.direction = data.raw_event.binary_options_option_changed1!.direction
                    if (data.raw_event.binary_options_option_changed1!.expiration_time) {
                        this.expirationTime = data.raw_event.binary_options_option_changed1!.expiration_time * 1000
                    }
                    break;
                case InstrumentType.DigitalOption:
                    order_ids = data.raw_event.digital_options_position_changed1!.order_ids
                    this.direction = data.raw_event.digital_options_position_changed1!.instrument_dir
                    if (data.raw_event.digital_options_position_changed1!.instrument_expiration) {
                        this.expirationTime = data.raw_event.digital_options_position_changed1!.instrument_expiration
                    }
                    break;
                case InstrumentType.MarginCfd:
                    order_ids = data.raw_event.marginal_cfd_position_changed1!.order_ids
                    break;
                case InstrumentType.MarginForex:
                    order_ids = data.raw_event.marginal_forex_position_changed1!.order_ids
                    break;
                case InstrumentType.MarginCrypto:
                    order_ids = data.raw_event.marginal_crypto_position_changed1!.order_ids
                    break
            }

            if (order_ids) {
                this.orderIds = order_ids
            } else {
                this.orderIds = [data.external_id]
            }
        } else {
            this.orderIds = [data.external_id]
        }
    }
}

class PositionsRawEvent {
    binary_options_option_changed1: BinaryOptionsRawEventItem | undefined
    digital_options_position_changed1: PositionsRawEventItem | undefined
    marginal_forex_position_changed1: PositionsRawEventItem | undefined
    marginal_cfd_position_changed1: PositionsRawEventItem | undefined
    marginal_crypto_position_changed1: PositionsRawEventItem | undefined
}

class BinaryOptionsRawEventItem {
    order_ids: number[] | undefined
    direction: string | undefined
    expiration_time: number | undefined
}

class PositionsRawEventItem {
    order_ids: number[] | undefined
    instrument_dir: string | undefined
    instrument_expiration: number | undefined
}

class PortfolioOrdersV2 {
    orders: PortfolioOrdersV2Order[] = []

    constructor(data: any) {
        for (const index in data.items) {
            this.orders.push(new PortfolioOrdersV2Order(data.items[index]))
        }
    }
}

class PortfolioOrdersV2Order {
    id: number | undefined
    instrumentType: string
    kind: string
    positionId: string
    status: string
    userId: number
    userBalanceId: number

    constructor(data: {
        id: string
        instrument_type: string
        kind: string
        position_id: string
        status: string
        user_id: number
        user_balance_id: number
        raw_event: OrdersRawEvent | undefined
    }) {
        this.instrumentType = data.instrument_type
        this.kind = data.kind
        this.positionId = data.position_id
        this.status = data.status
        this.userId = data.user_id
        this.userBalanceId = data.user_balance_id

        if (data.raw_event) {
            switch (data.instrument_type) {
                case InstrumentType.DigitalOption:
                    this.id = data.raw_event.digital_options_order_changed1!.id
                    break;
                case InstrumentType.MarginCfd:
                    this.id = data.raw_event.marginal_cfd_order_changed1!.id
                    break;
                case InstrumentType.MarginForex:
                    this.id = data.raw_event.marginal_forex_order_changed1!.id
                    break;
                case InstrumentType.MarginCrypto:
                    this.id = data.raw_event.marginal_crypto_order_changed1!.id
                    break
            }
        }
    }
}

class PortfolioOrderChangedV2 {
    id: number | undefined
    instrumentType: string
    kind: string
    positionId: string
    status: string
    userId: number
    userBalanceId: number

    constructor(data: {
        id: string
        instrument_type: string
        kind: string
        position_id: string
        status: string
        user_id: number
        user_balance_id: number
        raw_event: OrdersRawEvent | undefined
    }) {
        this.instrumentType = data.instrument_type
        this.kind = data.kind
        this.positionId = data.position_id
        this.status = data.status
        this.userId = data.user_id
        this.userBalanceId = data.user_balance_id

        if (data.raw_event) {
            switch (data.instrument_type) {
                case InstrumentType.DigitalOption:
                    this.id = data.raw_event.digital_options_order_changed1!.id
                    break;
                case InstrumentType.MarginCfd:
                    this.id = data.raw_event.marginal_cfd_order_changed1!.id
                    break;
                case InstrumentType.MarginForex:
                    this.id = data.raw_event.marginal_forex_order_changed1!.id
                    break;
                case InstrumentType.MarginCrypto:
                    this.id = data.raw_event.marginal_crypto_order_changed1!.id
                    break
            }
        }
    }
}

class OrdersRawEvent {
    digital_options_order_changed1: OrdersRawEventItem | undefined
    marginal_forex_order_changed1: OrdersRawEventItem | undefined
    marginal_cfd_order_changed1: OrdersRawEventItem | undefined
    marginal_crypto_order_changed1: OrdersRawEventItem | undefined
}

class OrdersRawEventItem {
    id: number

    constructor(data: {
        id: number
    }) {
        this.id = data.id
    }
}

class QuoteGeneratedV2 {
    activeId: number
    time: number
    ask: number
    bid: number
    value: number
    phase: string

    constructor(data: any) {
        this.activeId = data.active_id
        this.time = data.time
        this.ask = data.ask
        this.bid = data.bid
        this.value = data.value
        this.phase = data.phase
    }
}

class ExchangeRateGeneratedV2 {
    baseCurrency: string
    quoteCurrency: string
    ask: number
    bid: number
    changedAt: number

    constructor(data: any) {
        this.baseCurrency = data.base_currency
        this.quoteCurrency = data.quote_currency
        this.ask = parseFloat(data.ask)
        this.bid = parseFloat(data.bid)
        this.changedAt = data.changed_at
    }
}

class CandleGeneratedV1 {
    id: number
    activeId: number
    size: number
    at: number
    from: number
    to: number
    ask: number
    bid: number
    open: number
    close: number
    min: number
    max: number
    volume: number
    phase: string

    constructor(data: any) {
        this.id = data.id
        this.activeId = data.active_id
        this.size = data.size
        this.at = data.at
        this.from = data.from
        this.to = data.to
        this.ask = data.ask
        this.bid = data.bid
        this.open = data.open
        this.close = data.close
        this.min = data.min
        this.max = data.max
        this.volume = data.volume
        this.phase = data.phase
    }
}

// Outbound messages

class HttpGetTranslationsRequest implements HttpRequest<HttpGetTranslationsResponse> {
    constructor(private readonly lang: string, private readonly groups: string[]) {
    }

    method(): string {
        return 'GET'
    }

    path() {
        return '/api/lang/route-translations'
    }

    messageBody() {
        return {
            route: this.lang,
            groups: this.groups
        }
    }

    createResponse(status: number, data: any): HttpGetTranslationsResponse {
        return new HttpGetTranslationsResponse(data)
    }
}

class HttpGetTranslationsResponse {
    isSuccessful: boolean
    data: {
        result: Record<string, Record<string, string>>
    }

    constructor(data: any) {
        this.isSuccessful = data.isSuccessful
        this.data = data
    }
}

class HttpLoginRequest implements HttpRequest<HttpResponse<HttpLoginResponse>> {
    constructor(private readonly login: string, private readonly password: string) {
    }

    method(): string {
        return 'POST'
    }

    path() {
        return '/v2/login'
    }

    messageBody() {
        return {
            identifier: this.login,
            password: this.password
        }
    }

    createResponse(status: number, data: any): HttpResponse<HttpLoginResponse> {
        return new HttpResponse(status, new HttpLoginResponse(data))
    }
}

class HttpOAuthRequest {
    constructor(
        private readonly redirectUri: string,
        private readonly clientId: number,
        private readonly scope: string,
        private readonly codeChallenge: string,
        private readonly codeChallengeMethod: string,
        private readonly state?: string,
        private readonly affiliateId?: number,
        private readonly afftrack?: string,
        private readonly aff_model?: string,
    ) {
    }

    path(): string {
        return '/auth/oauth.v5/authorize';
    }

    queryParams(): URLSearchParams {
        const params = new URLSearchParams({
            response_type: 'code',
            redirect_uri: this.redirectUri,
            client_id: this.clientId.toString(),
            scope: this.scope,
            code_challenge: this.codeChallenge,
            code_challenge_method: this.codeChallengeMethod,
        });

        if (this.state) params.set('state', this.state);
        if (this.affiliateId) params.set('aff', String(this.affiliateId));
        if (this.afftrack) params.set('afftrack', this.afftrack);
        if (this.aff_model) params.set('aff_model', this.aff_model);

        return params;
    }

    buildUrl(baseUrl: string): string {
        return `${baseUrl}${this.path()}?${this.queryParams().toString()}`;
    }
}

class HttpAccessTokenRequest implements HttpRequest<HttpResponse<HttpAccessTokenResponse>> {
    constructor(
        private readonly code: string,
        private readonly clientId: number,
        private readonly codeVerifier: string,
        private readonly redirectUri: string,
    ) {
    }

    method(): string {
        return 'POST'
    }

    path() {
        return '/auth/oauth.v5/token'
    }

    messageBody() {
        return {
            grant_type: 'authorization_code',
            code: this.code,
            redirect_uri: this.redirectUri,
            client_id: this.clientId,
            code_verifier: this.codeVerifier,
        }
    }

    createResponse(status: number, data: any): HttpResponse<HttpAccessTokenResponse> {
        return new HttpResponse(status, new HttpAccessTokenResponse(data))
    }
}

class HttpAccessTokenResponse {
    accessToken: string
    tokenType: string
    expiresIn: number
    refreshToken?: string
    scope: string

    constructor(data: any) {
        this.accessToken = data.access_token
        this.tokenType = data.token_type
        this.expiresIn = data.expires_in
        this.scope = data.scope

        if (data.refresh_token) {
            this.refreshToken = data.refresh_token
        }
    }
}

class HttpRefreshAccessTokenRequest implements HttpRequest<HttpResponse<HttpRefreshAccessTokenResult>> {
    constructor(
        private readonly refreshToken: string,
        private readonly clientId: number,
        private readonly clientSecret: string,
    ) {
    }

    method(): string {
        return 'POST'
    }

    path() {
        return '/auth/oauth.v5/token'
    }

    messageBody() {
        return {
            grant_type: 'refresh_token',
            refresh_token: this.refreshToken,
            client_id: this.clientId,
            client_secret: this.clientSecret,
        }
    }

    createResponse(
        status: number,
        data: any
    ): HttpResponse<HttpRefreshAccessTokenResult> {
        if (status === 400) {
            return new HttpResponse(
                status,
                new HttpOAuthErrorResponse(data)
            )
        }

        return new HttpResponse(
            status,
            new HttpRefreshAccessTokenResponse(data)
        )
    }
}


type HttpRefreshAccessTokenResult =
    | HttpRefreshAccessTokenResponse
    | HttpOAuthErrorResponse

class HttpOAuthErrorResponse {
    code: string
    message: string

    constructor(data: any) {
        this.code = data.code
        this.message = data.message
    }
}

class HttpRefreshAccessTokenResponse {
    accessToken: string
    tokenType: string
    expiresIn: number
    refreshToken: string
    scope: string

    constructor(data: any) {
        this.accessToken = data.access_token
        this.tokenType = data.token_type
        this.expiresIn = data.expires_in
        this.refreshToken = data.refresh_token
        this.scope = data.scope
    }
}

class Authenticate implements Request<Authenticated> {
    constructor(private readonly ssid: string) {
    }

    messageName() {
        return 'authenticate'
    }

    messageBody() {
        return {
            ssid: this.ssid,
            protocol: 3,
            session_id: '',
            client_session_id: ''
        }
    }

    resultOnly(): boolean {
        return false
    }

    createResponse(data: any): Authenticated {
        return new Authenticated(data)
    }
}

class CallBinaryOptionsOpenBinaryOptionV2 implements Request<BinaryOptionsOptionV1> {
    constructor(
        private activeId: number,
        private expiredAt: number,
        private direction: string,
        private price: number,
        private userBalanceId: number,
        private profitPercent: number
    ) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'binary-options.open-option',
            version: '2.0',
            body: {
                active_id: this.activeId,
                direction: this.direction,
                expired: this.expiredAt,
                option_type_id: 1,
                price: this.price,
                user_balance_id: this.userBalanceId,
                profit_percent: this.profitPercent
            }
        }
    }

    createResponse(data: any): BinaryOptionsOptionV1 {
        return new BinaryOptionsOptionV1(data)
    }

    createError(status: number, data: any): Error {
        return createOpenOptionError(status, data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallPortfolioSubscribePositions implements Request<Result> {
    constructor(private frequency: string, private positionIds: string[]) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'portfolio.subscribe-positions',
            version: '1.0',
            body: {
                frequency: this.frequency,
                ids: this.positionIds
            }
        }
    }

    createResponse(data: any): Result {
        return new Result(data)
    }

    resultOnly(): boolean {
        return true
    }
}

class CallPortfolioGetOrdersV2 implements Request<PortfolioOrdersV2> {
    constructor(private userBalanceId: number) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'portfolio.get-orders',
            version: '2.0',
            body: {
                user_balance_id: this.userBalanceId,
                kind: 'deferred'
            }
        }
    }

    createResponse(data: any): PortfolioOrdersV2 {
        return new PortfolioOrdersV2(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallMarginClosePositionV1 implements Request<Result> {
    constructor(private marginInstrumentType: string, private positionId: number) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: `marginal-${this.marginInstrumentType}.close-position`,
            version: '1.0',
            body: {
                position_id: this.positionId
            }
        }
    }

    createResponse(data: any): Result {
        return new Result(data)
    }

    resultOnly(): boolean {
        return true
    }
}

class CallDigitalOptionsClosePositionV1 implements Request<Result> {
    constructor(private positionId: number) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'digital-options.close-position',
            version: '1.0',
            body: {
                position_id: this.positionId
            }
        }
    }

    createResponse(data: any): Result {
        return new Result(data)
    }

    resultOnly(): boolean {
        return true
    }
}

class CallBinaryOptionsSellOptionsV3 implements Request<Result> {
    constructor(private optionsIds: number[]) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'binary-options.sell-options',
            version: '3.0',
            body: {
                options_ids: this.optionsIds
            }
        }
    }

    createResponse(data: any): Result {
        return new Result(data)
    }

    resultOnly(): boolean {
        return true
    }
}

class CallBinaryOptionsOpenBlitzOptionV2 implements Request<BinaryOptionsOptionV1> {

    constructor(
        private activeId: number,
        private direction: string,
        private expirationSize: number,
        private price: number,
        private userBalanceId: number,
        private profitPercent: number,
    ) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'binary-options.open-option',
            version: '2.0',
            body: {
                active_id: this.activeId,
                direction: this.direction,
                expiration_size: this.expirationSize,
                expired: 0,
                option_type_id: 12,
                price: this.price,
                user_balance_id: this.userBalanceId,
                profit_percent: this.profitPercent,
            }
        }
    }

    createResponse(data: any): BinaryOptionsOptionV1 {
        return new BinaryOptionsOptionV1(data)
    }

    createError(status: number, data: any): Error {
        return createOpenOptionError(status, data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallBinaryOptionsOpenTurboOptionV2 implements Request<BinaryOptionsOptionV1> {
    constructor(
        private activeId: number,
        private expiredAt: number,
        private direction: string,
        private price: number,
        private userBalanceId: number,
        private profitPercent: number,
    ) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'binary-options.open-option',
            version: '2.0',
            body: {
                active_id: this.activeId,
                direction: this.direction,
                expired: this.expiredAt,
                option_type_id: 3,
                price: this.price,
                user_balance_id: this.userBalanceId,
                profit_percent: this.profitPercent,
            }
        }
    }

    createResponse(data: any): BinaryOptionsOptionV1 {
        return new BinaryOptionsOptionV1(data)
    }

    createError(status: number, data: any): Error {
        return createOpenOptionError(status, data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallCoreGetProfileV1 implements Request<CoreProfileV1> {
    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'core.get-profile',
            version: '1.0',
            body: {}
        }
    }

    createResponse(data: any): CoreProfileV1 {
        return new CoreProfileV1(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallInternalBillingResetTrainingBalanceV4 implements Request<Result> {
    constructor(private readonly userBalanceId: number, private readonly amount: number) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'internal-billing.reset-training-balance',
            version: '4.0',
            body: {
                user_balance_id: this.userBalanceId,
                amount: this.amount
            }
        }
    }

    createResponse(data: any): Result {
        return new Result(data)
    }

    resultOnly(): boolean {
        return true
    }
}

class CallDigitalOptionInstrumentsGetInstrumentsV3 implements Request<DigitalOptionInstrumentsInstrumentsV3> {
    constructor(
        private assetId: number,
    ) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'digital-option-instruments.get-instruments',
            version: '3.0',
            body: {
                asset_id: this.assetId
            }
        }
    }

    createResponse(data: any): DigitalOptionInstrumentsInstrumentsV3 {
        return new DigitalOptionInstrumentsInstrumentsV3(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallDigitalOptionInstrumentsGetUnderlyingListV3 implements Request<DigitalOptionInstrumentsUnderlyingListV3> {
    constructor(private filterSuspended: boolean) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'digital-option-instruments.get-underlying-list',
            version: '3.0',
            body: {
                filter_suspended: this.filterSuspended
            }
        }
    }

    createResponse(data: any): DigitalOptionInstrumentsUnderlyingListV3 {
        return new DigitalOptionInstrumentsUnderlyingListV3(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallDigitalOptionsPlaceDigitalOptionV3 implements Request<DigitalOptionPlacedV3> {
    constructor(
        private assetId: number,
        private instrumentId: string,
        private instrumentIndex: number,
        private amount: number,
        private userBalanceId: number,
    ) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'digital-options.place-digital-option',
            version: '3.0',
            body: {
                amount: this.amount.toString(),
                asset_id: this.assetId,
                instrument_id: this.instrumentId,
                instrument_index: this.instrumentIndex,
                user_balance_id: this.userBalanceId
            }
        }
    }

    createResponse(data: any): DigitalOptionPlacedV3 {
        return new DigitalOptionPlacedV3(data)
    }

    resultOnly(): boolean {
        return false
    }
}

/**
 * Error of an open-option request rejected because the sent profit percent does not match the current one
 * (status 4117). No option is opened.
 */
export class InvalidProfitPercentError extends Error {
    /**
     * @param status - Response status (4117).
     * @param actualCommission - Commission currently applied by the broker, if reported.
     * @param details - Raw error payload.
     */
    public constructor(
        message: string,
        public readonly status: number,
        public readonly actualCommission: number | undefined,
        public readonly details: any,
    ) {
        super(message)
        this.name = 'InvalidProfitPercentError'
        Object.setPrototypeOf(this, new.target.prototype)
    }

    /**
     * Profit percent currently applied by the broker, if reported.
     */
    public actualProfitPercent(): number | undefined {
        return this.actualCommission === undefined ? undefined : 100 - this.actualCommission
    }
}

function createOpenOptionError(status: number, data: any): Error {
    const message = `request is failed with status ${status} and message: ${data?.message}`
    if (status === 4117) {
        // result.actual_commission: {active_id, commission, option_type}
        const actual = data?.result?.actual_commission
        const commission = typeof actual === 'number' ? actual : actual?.commission
        return new InvalidProfitPercentError(
            message,
            status,
            typeof commission === 'number' ? commission : undefined,
            data,
        )
    }
    return Object.assign(new Error(message), {status, details: data})
}

/**
 * trading-settings.{blitz,turbo,binary}-option-trading-group-params-changed 1.0.
 * Routed by the gateway to the trading group of the current session.
 */
class SubscribeTradingSettingsOptionTradingGroupParamsChangedV1 implements SubscribeRequest<OptionTradingGroupParamsChangedV1> {
    constructor(private readonly instrumentType: OptionsInstrumentType) {
    }

    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            name: `${this.eventMicroserviceName()}.${this.eventName()}`,
            version: '1.0',
        }
    }

    eventMicroserviceName() {
        return 'trading-settings'
    }

    eventName() {
        return `${this.instrumentType}-trading-group-params-changed`
    }

    createEvent(data: any): OptionTradingGroupParamsChangedV1 {
        return new OptionTradingGroupParamsChangedV1(data)
    }
}

class OptionTradingGroupParamsChangedV1 {
    activeId: number
    commission: number | undefined

    constructor(data: { active_id: number, commissions?: { value?: number } | number }) {
        this.activeId = data.active_id
        const value = typeof data.commissions === 'number' ? data.commissions : data.commissions?.value
        this.commission = typeof value === 'number' ? value : undefined
    }
}

type OptionsInstrumentType = 'blitz-option' | 'turbo-option' | 'binary-option'

/**
 * Keeps blitz/turbo/binary actives in sync with the trading group of the current WebSocket session:
 * loads personalised initialization data, applies trading group commission changes as they are pushed,
 * and re-reads the data after a reconnect (a new session may belong to another trading group) or after
 * a 4117 rejection.
 *
 * From the moment the connection drops until fresh data is loaded the data is marked stale, and orders
 * wait for it (bounded) so that they are not sent with the previous session's commission.
 * @internal
 */
class OptionsActivesSync {
    private static readonly refreshIntervalMs = 600000
    private static readonly staleWaitTimeoutMs = 5000
    private static readonly loadTimeoutMs = 10000
    private static readonly retryInitialDelayMs = 1000
    private static readonly retryMaxDelayMs = 30000

    private readonly paramsChangedRequest: SubscribeTradingSettingsOptionTradingGroupParamsChangedV1
    private reloadPromise: Promise<boolean> | undefined
    private reloadAgain = false
    private readonly pushedDuringReload: Map<number, number> = new Map<number, number>()
    private stale: { promise: Promise<void>, resolve: () => void } | undefined
    private retryTimer: NodeJS.Timeout | undefined
    private retryDelayMs = OptionsActivesSync.retryInitialDelayMs
    private intervalId: NodeJS.Timeout | undefined
    private closed = false

    private readonly onDisconnected = (): void => {
        this.markStale()
    }

    private readonly onReconnected = (): void => {
        this.markStale()
        this.requestReload()
    }

    private readonly onParamsChanged = (event: OptionTradingGroupParamsChangedV1): void => {
        if (event.commission !== undefined && Number.isFinite(event.activeId)) {
            this.applyCommission(event.activeId, event.commission)
            if (this.reloadPromise) {
                // Newer than the snapshot being loaded: re-apply it once the snapshot lands.
                this.pushedDuringReload.set(event.activeId, event.commission)
            }
        } else {
            this.requestReload()
        }
    }

    constructor(
        private readonly wsApiClient: WsApiClient,
        instrumentType: OptionsInstrumentType,
        private readonly applyInitializationData: (data: InitializationDataV3) => void,
        private readonly applyCommission: (activeId: number, commission: number) => void,
    ) {
        this.paramsChangedRequest = new SubscribeTradingSettingsOptionTradingGroupParamsChangedV1(instrumentType)
    }

    async start(): Promise<void> {
        // Subscribe before loading so that no push is lost between the snapshot and the subscription.
        this.wsApiClient.subscribe(this.paramsChangedRequest, this.onParamsChanged).catch(() => {
            // Without push updates the data is still re-read after reconnects, on 4117 and periodically.
        })
        try {
            this.applyInitializationData(await this.loadWithTimeout())
        } catch (e) {
            this.close()
            throw e
        }
        this.wsApiClient.subscribeOnDisconnected(this.onDisconnected)
        this.wsApiClient.subscribeOnReconnected(this.onReconnected)
        this.intervalId = setInterval(() => this.requestReload(), OptionsActivesSync.refreshIntervalMs)
    }

    /**
     * Called when an order was rejected with 4117: marks the data stale and re-reads it.
     */
    onProfitPercentRejected(): void {
        this.markStale()
        this.requestReload()
    }

    /**
     * Waits (bounded) until stale data has been re-read. Returns immediately when the data is fresh;
     * periodic refreshes do not delay orders.
     */
    async waitUntilFresh(timeoutMs: number = OptionsActivesSync.staleWaitTimeoutMs): Promise<void> {
        if (!this.stale) {
            return
        }
        let timer: NodeJS.Timeout | undefined
        await Promise.race([
            this.stale.promise,
            new Promise<void>((resolve) => {
                timer = setTimeout(resolve, timeoutMs)
            }),
        ])
        clearTimeout(timer)
    }

    close(): void {
        this.closed = true
        if (this.intervalId) {
            clearInterval(this.intervalId)
        }
        if (this.retryTimer) {
            clearTimeout(this.retryTimer)
            this.retryTimer = undefined
        }
        this.wsApiClient.unsubscribeOnDisconnected(this.onDisconnected)
        this.wsApiClient.unsubscribeOnReconnected(this.onReconnected)
        this.wsApiClient.unsubscribe(this.paramsChangedRequest).catch(() => {
            // The connection may already be closed.
        })
        this.markFresh()
    }

    /**
     * Starts a re-read, or schedules one more after the in-flight re-read if it may already be outdated.
     */
    private requestReload(): void {
        if (this.closed) {
            return
        }
        if (this.reloadPromise) {
            this.reloadAgain = true
            return
        }
        void this.reload()
    }

    private reload(): Promise<boolean> {
        if (this.reloadPromise) {
            return this.reloadPromise
        }
        if (this.retryTimer) {
            clearTimeout(this.retryTimer)
            this.retryTimer = undefined
        }
        this.pushedDuringReload.clear()
        this.reloadPromise = this.loadWithTimeout()
            .then((data) => {
                if (this.closed) {
                    return false
                }
                this.applyInitializationData(data)
                for (const [activeId, commission] of this.pushedDuringReload) {
                    this.applyCommission(activeId, commission)
                }
                this.retryDelayMs = OptionsActivesSync.retryInitialDelayMs
                this.markFresh()
                return true
            }, () => {
                this.scheduleRetry()
                return false
            })
            .finally(() => {
                this.reloadPromise = undefined
                this.pushedDuringReload.clear()
                if (this.reloadAgain) {
                    this.reloadAgain = false
                    this.requestReload()
                }
            })
        return this.reloadPromise
    }

    /**
     * Retries a failed re-read with backoff while the data is stale (after a reconnect or a 4117).
     */
    private scheduleRetry(): void {
        if (this.closed || !this.stale || this.retryTimer) {
            return
        }
        this.retryTimer = setTimeout(() => {
            this.retryTimer = undefined
            this.requestReload()
        }, this.retryDelayMs)
        this.retryDelayMs = Math.min(this.retryDelayMs * 2, OptionsActivesSync.retryMaxDelayMs)
    }

    private markStale(): void {
        if (this.stale || this.closed) {
            return
        }
        let resolve!: () => void
        const promise = new Promise<void>((r) => {
            resolve = r
        })
        this.stale = {promise, resolve}
    }

    private markFresh(): void {
        this.stale?.resolve()
        this.stale = undefined
    }

    private async loadWithTimeout(): Promise<InitializationDataV3> {
        let timer: NodeJS.Timeout | undefined
        try {
            return await Promise.race([
                this.wsApiClient.doRequest<InitializationDataV3>(new CallBinaryOptionsGetInitializationDataV4()),
                new Promise<never>((_, reject) => {
                    timer = setTimeout(() => reject(new Error('initialization data request timed out')), OptionsActivesSync.loadTimeoutMs)
                }),
            ])
        } finally {
            clearTimeout(timer)
        }
    }
}

/**
 * binary-options.get-initialization-data 4.0: same response as 3.0, but personalised by the trading-settings
 * microservice, i.e. commissions are those of the session's trading group.
 */
class CallBinaryOptionsGetInitializationDataV4 implements Request<InitializationDataV3> {
    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'binary-options.get-initialization-data',
            version: '4.0',
            body: {}
        }
    }

    createResponse(data: any): InitializationDataV3 {
        return new InitializationDataV3(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallBalancesGetAvailableBalancesV1 implements Request<BalancesAvailableBalancesV1> {
    constructor(private readonly typesIds: number[]) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'balances.get-available-balances',
            version: '1.0',
            body: {
                types_ids: this.typesIds
            }
        }
    }

    createResponse(data: any): BalancesAvailableBalancesV1 {
        return new BalancesAvailableBalancesV1(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallPortfolioGetPositionsV4 implements Request<PortfolioPositionsV4> {
    constructor(private readonly instrumentTypes: string[], private readonly limit: number, private readonly offset: number) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'portfolio.get-positions',
            version: '4.0',
            body: {
                instrument_types: this.instrumentTypes,
                limit: this.limit,
                offset: this.offset
            }
        }
    }

    createResponse(data: any): PortfolioPositionsV4 {
        return new PortfolioPositionsV4(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallPortfolioGetHistoryPositionsV2 implements Request<PortfolioPositionsHistoryV2> {
    private readonly instrumentTypes: string[];
    private readonly externalId: number | undefined;
    private readonly userId: number | undefined;
    private readonly end: number | undefined;
    private readonly limit: number | undefined;
    private readonly offset: number | undefined;

    constructor(data: {
        instrumentTypes: string[],
        externalId?: number,
        userId?: number,
        end?: number,
        limit?: number,
        offset?: number
    }) {
        this.instrumentTypes = data.instrumentTypes;
        this.externalId = data.externalId;
        this.userId = data.userId;
        this.end = data.end;
        this.limit = data.limit;
        this.offset = data.offset;
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        const body: any = {
            instrument_types: this.instrumentTypes
        };

        if (this.externalId !== undefined) body.external_id = this.externalId;
        if (this.userId !== undefined) body.user_id = this.userId;
        if (this.end !== undefined) body.end = this.end;
        if (this.limit !== undefined) body.limit = this.limit;
        if (this.offset !== undefined) body.offset = this.offset;

        return {
            name: 'portfolio.get-history-positions',
            version: '2.0',
            body
        };
    }

    createResponse(data: any): PortfolioPositionsHistoryV2 {
        return new PortfolioPositionsHistoryV2(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallQuotesHistoryGetCandlesV2 implements Request<QuotesHistoryCandlesV2> {
    private readonly activeId: number;
    private readonly size: number;

    private readonly from: number | undefined;
    private readonly to: number | undefined;
    private readonly fromId: number | undefined;
    private readonly toId: number | undefined;
    private readonly count: number | undefined;
    private readonly backoff: number | undefined;
    private readonly onlyClosed: boolean | undefined;
    private readonly kind: string | undefined;
    private readonly splitNormalization: boolean | undefined;

    constructor(data: {
        activeId: number,
        size: number,
        options: {
            from?: number,
            to?: number,
            fromId?: number,
            toId?: number,
            count?: number,
            backoff?: number,
            onlyClosed?: boolean,
            kind?: string,
            splitNormalization?: boolean,
        } | undefined
    }) {
        this.activeId = data.activeId;
        this.size = data.size;

        if (data.options) {
            this.from = data.options.from;
            this.to = data.options.to;
            this.fromId = data.options.fromId;
            this.toId = data.options.toId;
            this.count = data.options.count;
            this.backoff = data.options.backoff;
            this.onlyClosed = data.options.onlyClosed;
            this.kind = data.options.kind;
            this.splitNormalization = data.options.splitNormalization;
        }
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'quotes-history.get-candles',
            version: '2.0',
            body: {
                active_id: this.activeId,
                size: this.size,
                from: this.from,
                to: this.to,
                from_id: this.fromId,
                to_id: this.toId,
                count: this.count,
                backoff: this.backoff,
                only_closed: this.onlyClosed,
                kind: this.kind,
                split_normalization: this.splitNormalization,
            }
        }
    }

    createResponse(data: any): QuotesHistoryCandlesV2 {
        return new QuotesHistoryCandlesV2(data)
    }

    createError(status: number, data: any): Error {
        const error = new Error(`request is failed with status ${status} and message: ${this.formatErrorMessage(data)}`);

        return Object.assign(error, {
            status,
            details: data,
            requestName: 'quotes-history.get-candles',
            requestVersion: '2.0',
            activeId: this.activeId,
            size: this.size,
            options: {
                from: this.from,
                to: this.to,
                fromId: this.fromId,
                toId: this.toId,
                count: this.count,
                backoff: this.backoff,
                onlyClosed: this.onlyClosed,
                kind: this.kind,
                splitNormalization: this.splitNormalization,
            }
        });
    }

    private formatErrorMessage(data: any): string {
        if (data && typeof data === 'object' && !Array.isArray(data)) {
            if ('message' in data && data.message !== undefined) {
                return String(data.message);
            }

            const entries = Object.keys(data)
                .sort()
                .map((key) => `${key}: ${this.formatErrorValue(data[key])}`);

            if (entries.length > 0) {
                return entries.join('; ');
            }
        }

        if (typeof data === 'string') {
            return data;
        }

        return this.stringifyErrorValue(data) ?? 'unknown error';
    }

    private formatErrorValue(value: any): string {
        return typeof value === 'string'
            ? value
            : this.stringifyErrorValue(value) ?? String(value);
    }

    private stringifyErrorValue(value: any): string | undefined {
        try {
            return JSON.stringify(value);
        } catch {
            return undefined;
        }
    }

    resultOnly(): boolean {
        return false
    }
}

class QuotesHistoryCandlesV2 {
    candles: Candle[] = []

    constructor(data: any) {
        for (const index in data.candles) {
            this.candles.push(new Candle(data.candles[index]))
        }
    }
}

class CallQuotesGetFirstCandlesV1 implements Request<QuotesFirstCandlesV1> {
    private readonly activeId: number;
    private readonly splitNormalization: boolean | undefined;

    constructor(
        activeId: number,
        splitNormalization?: boolean | undefined,
    ) {
        this.activeId = activeId;

        if (splitNormalization === undefined) {
            this.splitNormalization = false; // Default value if not provided
        } else {
            this.splitNormalization = splitNormalization;
        }
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'get-first-candles',
            version: '1.0',
            body: {
                active_id: this.activeId,
                split_normalization: this.splitNormalization,
            }
        }
    }

    createResponse(data: any): QuotesFirstCandlesV1 {
        return new QuotesFirstCandlesV1(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class QuotesFirstCandlesV1 {
    candlesBySize: Record<number, Candle> = {}

    constructor(data: any) {
        for (const size in data.candles_by_size) {
            const sizeNumber = Number(size);
            this.candlesBySize[sizeNumber] = new Candle(data.candles_by_size[sizeNumber]);
        }
    }
}

class SetOptions implements Request<Result> {
    constructor(private readonly sendResults: boolean) {
    }

    messageName() {
        return 'setOptions'
    }

    messageBody() {
        return {
            sendResults: this.sendResults
        }
    }

    resultOnly(): boolean {
        return true
    }

    createResponse(data: any): Result {
        return new Result(data)
    }
}

class SubscribePortfolioPositionsStateV1 implements SubscribeRequest<PortfolioPositionsStateV1> {
    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            name: `${this.eventMicroserviceName()}.${this.eventName()}`,
            version: '1.0',
        }
    }

    eventMicroserviceName() {
        return 'portfolio'
    }

    eventName() {
        return 'positions-state'
    }

    createEvent(data: any): PortfolioPositionsStateV1 {
        return new PortfolioPositionsStateV1(data)
    }
}

class SubscribeDigitalOptionInstrumentsInstrumentGeneratedV3 implements SubscribeRequest<DigitalOptionInstrumentsInstrumentGeneratedV3> {
    constructor(
        private assetId: number,
    ) {
    }

    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            name: `${this.eventMicroserviceName()}.${this.eventName()}`,
            version: '3.0',
            params: {
                routingFilters: {
                    asset_id: this.assetId
                }
            }
        }
    }

    eventMicroserviceName() {
        return 'digital-option-instruments'
    }

    eventName() {
        return 'instrument-generated'
    }

    createEvent(data: any): DigitalOptionInstrumentsInstrumentGeneratedV3 {
        return new DigitalOptionInstrumentsInstrumentGeneratedV3(data)
    }
}

class SubscribeTradingSettingsDigitalOptionClientPriceGeneratedV1 implements SubscribeRequest<DigitalOptionClientPriceGeneratedV1> {
    constructor(
        private instrumentType: string,
        private assetId: number,
        private instrumentIndex: number,
    ) {
    }

    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            name: `${this.eventMicroserviceName()}.${this.eventName()}`,
            version: '1.0',
            params: {
                routingFilters: {
                    asset_id: this.assetId,
                    instrument_index: this.instrumentIndex,
                    instrument_type: this.instrumentType
                }
            }
        }
    }

    eventMicroserviceName() {
        return 'trading-settings'
    }

    eventName() {
        return 'digital-option-client-price-generated'
    }

    createEvent(data: any): DigitalOptionClientPriceGeneratedV1 {
        return new DigitalOptionClientPriceGeneratedV1(data)
    }
}

class SubscribeDigitalOptionInstrumentsUnderlyingListChangedV3 implements SubscribeRequest<DigitalOptionInstrumentsUnderlyingListChangedV3> {
    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            name: `${this.eventMicroserviceName()}.${this.eventName()}`,
            version: '3.0'
        }
    }

    eventMicroserviceName() {
        return 'digital-option-instruments'
    }

    eventName() {
        return 'underlying-list-changed'
    }

    createEvent(data: any): DigitalOptionInstrumentsUnderlyingListChangedV3 {
        return new DigitalOptionInstrumentsUnderlyingListChangedV3(data)
    }
}

class SubscribeMessage implements Request<Result> {
    constructor(private readonly body: any) {
    }

    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return this.body
    }

    resultOnly(): boolean {
        return true
    }

    createResponse(data: any): Result {
        return new Result(data)
    }
}

class UnsubscribeMessage implements Request<Result> {
    constructor(private readonly body: any) {
    }

    messageName() {
        return 'unsubscribeMessage'
    }

    messageBody() {
        return this.body
    }

    resultOnly(): boolean {
        return true
    }

    createResponse(data: any): Result {
        return new Result(data)
    }
}

class SubscribeBalancesBalanceChangedV1 implements SubscribeRequest<BalancesBalanceChangedV1> {
    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            name: `${this.eventMicroserviceName()}.${this.eventName()}`,
            version: '1.0'
        }
    }

    eventMicroserviceName() {
        return 'balances'
    }

    eventName() {
        return 'balance-changed'
    }

    createEvent(data: any): BalancesBalanceChangedV1 {
        return new BalancesBalanceChangedV1(data)
    }
}

class SubscribePortfolioPositionChangedV3 implements SubscribeRequest<PortfolioPositionChangedV3> {
    constructor(private readonly userId: number) {
    }

    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            name: `${this.eventMicroserviceName()}.${this.eventName()}`,
            version: '3.0',
            params: {
                routingFilters: {
                    user_id: this.userId,
                }
            }
        }
    }

    eventMicroserviceName() {
        return 'portfolio'
    }

    eventName() {
        return 'position-changed'
    }

    createEvent(data: any): PortfolioPositionChangedV3 {
        return new PortfolioPositionChangedV3(data)
    }
}

class SubscribePortfolioOrderChangedV2 implements SubscribeRequest<PortfolioOrderChangedV2> {
    constructor(private readonly userId: number, private readonly instrumentType: string) {
    }

    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            name: `${this.eventMicroserviceName()}.${this.eventName()}`,
            version: '2.0',
            params: {
                routingFilters: {
                    user_id: this.userId,
                    instrument_type: this.instrumentType
                }
            }
        }
    }

    eventMicroserviceName() {
        return 'portfolio'
    }

    eventName() {
        return 'order-changed'
    }

    createEvent(data: any): PortfolioOrderChangedV2 {
        return new PortfolioOrderChangedV2(data)
    }
}

class SubscribeQuoteGeneratedV2 implements SubscribeRequest<QuoteGeneratedV2> {
    activeId

    constructor(activeId: number) {
        this.activeId = activeId
    }

    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            name: `${this.eventName()}`,
            version: '2.0',
            params: {
                routingFilters: {
                    active_id: this.activeId
                }
            }
        }
    }

    eventMicroserviceName() {
        return 'quotes'
    }

    eventName() {
        return 'quote-generated'
    }

    createEvent(data: any): QuoteGeneratedV2 {
        return new QuoteGeneratedV2(data)
    }
}

class SubscribeExchangeRateGeneratedV2 implements SubscribeRequest<ExchangeRateGeneratedV2> {
    constructor(private readonly baseCurrency: string, private readonly quoteCurrency: string) {
    }

    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            // Dotted, microservice-prefixed form is required by exchange-rates 2.0 (NOT the bare
            // event name used by SubscribeQuoteGeneratedV2). A bare name silently never starts the stream.
            name: `${this.eventMicroserviceName()}.${this.eventName()}`,
            version: '2.0',
            params: {
                routingFilters: {
                    base_currency: this.baseCurrency,
                    quote_currency: this.quoteCurrency,
                }
            }
        }
    }

    eventMicroserviceName() {
        return 'exchange-rates'
    }

    eventName() {
        return 'exchange-rate-generated'
    }

    createEvent(data: any): ExchangeRateGeneratedV2 {
        return new ExchangeRateGeneratedV2(data)
    }
}

class SubscribeCandleGeneratedV1 implements SubscribeRequest<CandleGeneratedV1> {
    activeId
    size

    constructor(activeId: number, size: number) {
        this.activeId = activeId
        this.size = size
    }

    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            name: `${this.eventName()}`,
            version: '1.0',
            params: {
                routingFilters: {
                    active_id: this.activeId,
                    size: this.size,
                }
            }
        }
    }

    eventMicroserviceName() {
        return 'quotes'
    }

    eventName() {
        return 'candle-generated'
    }

    createEvent(data: any): CandleGeneratedV1 {
        return new CandleGeneratedV1(data)
    }
}

class CallMarginCancelPendingOrderV1 implements Request<Result> {
    constructor(private marginInstrumentType: string, private orderId: number) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: `marginal-${this.marginInstrumentType}.cancel-pending-order`,
            version: '1.0',
            body: {
                order_id: this.orderId
            }
        }
    }

    createResponse(data: any): Result {
        return new Result(data)
    }

    resultOnly(): boolean {
        return true
    }
}

class CallMarginPlaceStopOrderV1 implements Request<MarginOrderPlacedV1> {
    private readonly stopLoss: {
        value: string
        type: string
    } | undefined

    private readonly takeProfit: {
        value: string
        type: string
    } | undefined

    constructor(
        private side: string,
        private userBalanceId: number,
        private count: string,
        private stopPrice: string,
        private instrumentId: string,
        private instrumentActiveId: number,
        private leverage: string,
        private instrumentType: string,
        stopLoss: MarginTradingTPSL | null,
        takeProfit: MarginTradingTPSL | null,
    ) {
        if (stopLoss) {
            this.stopLoss = {
                value: stopLoss.value.toString(),
                type: stopLoss.type,
            }
        }


        if (takeProfit) {
            this.takeProfit = {
                value: takeProfit.value.toString(),
                type: takeProfit.type,
            }
        }
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: `marginal-${this.instrumentType}.place-stop-order`,
            version: '1.0',
            body: {
                side: this.side,
                user_balance_id: this.userBalanceId,
                count: this.count,
                stop_price: this.stopPrice,
                instrument_id: this.instrumentId,
                instrument_active_id: this.instrumentActiveId,
                leverage: this.leverage,
                stop_loss: this.stopLoss,
                take_profit: this.takeProfit
            }
        }
    }

    createResponse(data: any): MarginOrderPlacedV1 {
        return new MarginOrderPlacedV1(data)
    }

    resultOnly(): boolean {
        return false
    }
}


class CallMarginPlaceLimitOrderV1 implements Request<MarginOrderPlacedV1> {
    private readonly stopLoss: {
        value: string
        type: string
    } | undefined

    private readonly takeProfit: {
        value: string
        type: string
    } | undefined

    constructor(
        private side: string,
        private userBalanceId: number,
        private count: string,
        private limitPrice: string,
        private instrumentId: string,
        private instrumentActiveId: number,
        private leverage: string,
        private instrumentType: string,
        stopLoss: MarginTradingTPSL | null,
        takeProfit: MarginTradingTPSL | null,
    ) {
        if (stopLoss) {
            this.stopLoss = {
                value: stopLoss.value.toString(),
                type: stopLoss.type,
            }
        }


        if (takeProfit) {
            this.takeProfit = {
                value: takeProfit.value.toString(),
                type: takeProfit.type,
            }
        }
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: `marginal-${this.instrumentType}.place-limit-order`,
            version: '1.0',
            body: {
                side: this.side,
                user_balance_id: this.userBalanceId,
                count: this.count,
                limit_price: this.limitPrice,
                instrument_id: this.instrumentId,
                instrument_active_id: this.instrumentActiveId,
                leverage: this.leverage,
                stop_loss: this.stopLoss,
                take_profit: this.takeProfit
            }
        }
    }

    createResponse(data: any): MarginOrderPlacedV1 {
        return new MarginOrderPlacedV1(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallMarginPlaceMarketOrderV1 implements Request<MarginOrderPlacedV1> {
    private readonly stopLoss: {
        value: string
        type: string
    } | undefined

    private readonly takeProfit: {
        value: string
        type: string
    } | undefined

    constructor(
        private side: string,
        private userBalanceId: number,
        private count: string,
        private instrumentId: string,
        private instrumentActiveId: number,
        private leverage: string,
        private instrumentType: string,
        stopLoss: MarginTradingTPSL | null,
        takeProfit: MarginTradingTPSL | null,
    ) {
        if (stopLoss) {
            this.stopLoss = {
                value: stopLoss.value.toString(),
                type: stopLoss.type,
            }
        }


        if (takeProfit) {
            this.takeProfit = {
                value: takeProfit.value.toString(),
                type: takeProfit.type,
            }
        }
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: `marginal-${this.instrumentType}.place-market-order`,
            version: '1.0',
            body: {
                side: this.side,
                user_balance_id: this.userBalanceId,
                count: this.count,
                instrument_id: this.instrumentId,
                instrument_active_id: this.instrumentActiveId,
                leverage: this.leverage,
                stop_loss: this.stopLoss,
                take_profit: this.takeProfit
            }
        }
    }

    createResponse(data: any): MarginOrderPlacedV1 {
        return new MarginOrderPlacedV1(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallMarginInstrumentsGetUnderlyingListV1 implements Request<MarginInstrumentsUnderlyingListV1> {
    constructor(private marginInstrumentType: string) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: `marginal-${this.marginInstrumentType}-instruments.get-underlying-list`,
            version: '1.0',
            body: {}
        }
    }

    createResponse(data: any): MarginInstrumentsUnderlyingListV1 {
        return new MarginInstrumentsUnderlyingListV1(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class SubscribeMarginInstrumentsUnderlyingListChangedV1 implements SubscribeRequest<MarginInstrumentsUnderlyingListChangedV1> {
    constructor(private marginInstrumentType: string) {
    }

    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            name: `${this.eventMicroserviceName()}.${this.eventName()}`,
            version: '1.0'
        }
    }

    eventMicroserviceName() {
        return `marginal-${this.marginInstrumentType}-instruments`
    }

    eventName() {
        return 'underlying-list-changed'
    }

    createEvent(data: any): MarginInstrumentsUnderlyingListChangedV1 {
        return new MarginInstrumentsUnderlyingListChangedV1(data)
    }
}

class CallMarginInstrumentsGetInstrumentsListV1 implements Request<MarginInstrumentsInstrumentsListV1> {
    constructor(
        private activeId: number,
        private marginInstrumentType: string,
    ) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: `marginal-${this.marginInstrumentType}-instruments.get-instruments-list`,
            version: '1.0',
            body: {
                active_id: this.activeId
            }
        }
    }

    createResponse(data: any): MarginInstrumentsInstrumentsListV1 {
        return new MarginInstrumentsInstrumentsListV1(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallMarginGetMarginBalanceV1 implements Request<MarginPortfolioBalanceV1> {
    constructor(private readonly userBalanceId: number) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'marginal-portfolio.get-marginal-balance',
            version: '1.0',
            body: {
                user_balance_id: this.userBalanceId
            }
        }
    }

    createResponse(data: any): MarginPortfolioBalanceV1 {
        return new MarginPortfolioBalanceV1(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CallSubscribeMarginPortfolioBalanceChangedV1 implements Request<Result> {
    constructor(private readonly userBalanceId: number) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'marginal-portfolio.subscribe-balance-changed',
            version: '1.0',
            body: {
                user_balance_id: this.userBalanceId
            }
        }
    }

    createResponse(data: any): Result {
        return new Result(data)
    }

    resultOnly(): boolean {
        return true
    }
}

class SubscribeMarginPortfolioBalanceChangedV1 implements SubscribeRequest<MarginPortfolioBalanceV1> {
    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            name: `${this.eventMicroserviceName()}.${this.eventName()}`,
            version: '1.0'
        }
    }

    eventMicroserviceName() {
        return 'marginal-portfolio'
    }

    eventName() {
        return 'balance-changed'
    }

    createEvent(data: any): MarginPortfolioBalanceV1 {
        return new MarginPortfolioBalanceV1(data)
    }
}

class CallGetCurrencyV5 implements Request<CurrencyV5> {
    constructor(private readonly currencyCode: string) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'get-currency',
            version: '5.0',
            body: {
                name: this.currencyCode
            }
        }
    }

    createResponse(data: any): CurrencyV5 {
        return new CurrencyV5(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class CurrencyV5 {
    id: number
    name: string
    description: string
    symbol: string
    isVisible: boolean
    mask: string
    isTradable: boolean
    code: string
    unit: number
    rate: number
    rateUsd: number
    minDealAmount: number
    maxDealAmount: number
    minorUnits: number
    image: string
    isCrypto: boolean
    isInout: boolean
    interestRate: number

    constructor(data: any) {
        this.id = data.id
        this.name = data.name
        this.description = data.description
        this.symbol = data.symbol
        this.isVisible = data.is_visible
        this.mask = data.mask
        this.isTradable = data.is_tradable
        this.code = data.code
        this.unit = data.unit
        this.rate = data.rate
        this.rateUsd = data.rate_usd
        this.minDealAmount = data.min_deal_amount
        this.maxDealAmount = data.max_deal_amount
        this.minorUnits = data.minor_units
        this.image = data.image
        this.isCrypto = data.is_crypto
        this.isInout = data.is_inout
        this.interestRate = data.interest_rate
    }
}


class CallGetActiveV5 implements Request<ActiveV5> {
    constructor(private readonly activeId: number) {
    }

    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'get-active',
            version: '5.0',
            body: {
                id: this.activeId
            }
        }
    }

    createResponse(data: any): ActiveV5 {
        return new ActiveV5(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class ActiveV5 {
    id: number
    name: string
    description: string
    image: string
    isOtc: boolean
    timeFrom: string
    timeTo: string
    precision: number
    pipScale: number
    spreadPlus: number
    spreadMinus: number
    expirationDays: number[]
    currencyLeftSide: string
    currencyRightSide: string
    type: string
    minQty: number
    qtyStep: number
    typeQty: string

    constructor(data: any) {
        this.id = data.id
        this.name = data.name
        this.description = data.description
        this.image = data.image
        this.isOtc = data.is_otc
        this.timeFrom = data.time_from
        this.timeTo = data.time_to
        this.precision = data.precision
        this.pipScale = data.pip_scale
        this.spreadPlus = data.spread_plus
        this.spreadMinus = data.spread_minus
        this.expirationDays = data.expiration_days
        this.currencyLeftSide = data.currency_left_side
        this.currencyRightSide = data.currency_right_side
        this.type = data.type
        this.minQty = data.min_qty
        this.qtyStep = data.qty_step
        this.typeQty = data.type_qty
    }
}

class CallGetFeaturesV2 implements Request<FeaturesV2> {
    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'features.get-features',
            version: '2.0',
            body: {
                category: 'client-sdk-js',
            }
        }
    }

    createResponse(data: any): FeaturesV2 {
        return new FeaturesV2(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class FeaturesV2 {
    features: FeaturesV2Item[] = []

    constructor(data: any) {
        for (const index in data.features) {
            this.features.push(new FeaturesV2Item(data.features[index]))
        }
    }
}

class FeaturesV2Item {
    id: number
    name: string
    category: string
    version: string
    status: string
    params: any

    constructor(msg: any) {
        this.id = msg.id
        this.name = msg.name
        this.category = msg.category
        this.version = msg.version
        this.status = msg.status
        this.params = msg.params
    }
}


class MarginPortfolioBalanceV1 {
    id: number
    type: number
    cash: number
    bonus: number
    currency: string
    userId: number
    pnl: number
    pnlNet: number
    equity: number
    equityUsd: number
    swap: number
    dividends: number
    margin: number
    available: number
    marginLevel: number
    stopOutLevel: number

    constructor(data: {
        id: number
        type: number
        cash: string
        bonus: string
        currency: string
        user_id: number
        pnl: string
        pnl_net: string
        equity: string
        equity_usd: string
        swap: string
        dividends: string
        margin: string
        available: string
        margin_level: string
        stop_out_level: string
    }) {
        this.id = data.id
        this.type = data.type
        this.cash = parseFloat(data.cash)
        this.bonus = parseFloat(data.bonus)
        this.currency = data.currency
        this.userId = data.user_id
        this.pnl = parseFloat(data.pnl)
        this.pnlNet = parseFloat(data.pnl_net)
        this.equity = parseFloat(data.equity)
        this.equityUsd = parseFloat(data.equity_usd)
        this.swap = parseFloat(data.swap)
        this.dividends = parseFloat(data.dividends)
        this.margin = parseFloat(data.margin)
        this.available = parseFloat(data.available)
        this.marginLevel = parseFloat(data.margin_level)
        this.stopOutLevel = parseFloat(data.stop_out_level)
    }
}

class MarginInstrumentsUnderlyingListV1 {
    items: MarginInstrumentsUnderlyingListV1Item[] = []

    constructor(data: {
        items: {
            active_id: number
            is_suspended: boolean
            name: string
            schedule: {
                open: number,
                close: number,
            }[]
        }[]
    }) {
        for (const index in data.items) {
            const underlying = data.items[index]
            this.items.push(new MarginInstrumentsUnderlyingListV1Item(
                underlying.active_id,
                underlying.is_suspended,
                underlying.name,
                underlying.schedule,
            ))
        }
    }
}

class MarginInstrumentsUnderlyingListChangedV1 {
    type: string
    items: MarginInstrumentsUnderlyingListV1Item[] = []

    constructor(data: {
        type: string
        items: {
            active_id: number
            is_suspended: boolean
            name: string
            schedule: {
                open: number,
                close: number,
            }[]
        }[]
    }) {
        this.type = data.type
        for (const index in data.items) {
            const underlying = data.items[index]
            this.items.push(new MarginInstrumentsUnderlyingListV1Item(
                underlying.active_id,
                underlying.is_suspended,
                underlying.name,
                underlying.schedule,
            ))
        }
    }
}

class MarginInstrumentsUnderlyingListV1Item {
    constructor(
        public activeId: number,
        public isSuspended: boolean,
        public name: string,
        public schedule: {
            open: number,
            close: number,
        }[],
    ) {
    }
}

class MarginInstrumentsInstrumentsListV1 {
    items: MarginInstrumentsInstrumentsListV1Item[] = []

    constructor(data: any) {
        const dynamicLeverageProfiles = new Map<number, MarginInstrumentsInstrumentsListV1DynamicLeverageProfile[]>()
        if (data.dynamic_leverage_profiles) {
            for (const index in data.dynamic_leverage_profiles) {
                const dynamicLeverageProfile = data.dynamic_leverage_profiles[index]
                dynamicLeverageProfiles.set(dynamicLeverageProfile.id, dynamicLeverageProfile.items)
            }
        }

        for (const index in data.items) {
            const instrument = data.items[index]

            if (dynamicLeverageProfiles.has(instrument.leverage_profile)) {
                this.items.push(new MarginInstrumentsInstrumentsListV1Item(instrument, dynamicLeverageProfiles.get(instrument.leverage_profile)))
            } else {
                this.items.push(new MarginInstrumentsInstrumentsListV1Item(instrument))
            }
        }
    }
}

class MarginInstrumentsInstrumentsListV1DynamicLeverageProfile {
    equity: number
    leverage: number

    constructor(data: any) {
        this.equity = data.equity
        this.leverage = data.leverage
    }
}

class MarginInstrumentsInstrumentsListV1Item {
    id: string
    activeId: number
    allowLongPosition: boolean
    allowShortPosition: boolean
    defaultLeverage: number
    leverageProfile: number
    dynamicLeverageProfile: MarginInstrumentsInstrumentsListV1DynamicLeverageProfile[] = []
    isSuspended: boolean
    minQty: string
    qtyStep: string
    tradable: MarginInstrumentsInstrumentsListV1Tradable

    constructor(msg: any, dynamicLeverageProfile: MarginInstrumentsInstrumentsListV1DynamicLeverageProfile[] = []) {
        this.id = msg.id
        this.activeId = msg.active_id
        this.allowLongPosition = msg.allow_long_position
        this.allowShortPosition = msg.allow_short_position
        this.defaultLeverage = msg.default_leverage
        this.leverageProfile = msg.leverage_profile
        this.dynamicLeverageProfile = dynamicLeverageProfile
        this.isSuspended = msg.is_suspended
        this.minQty = msg.min_qty
        this.qtyStep = msg.qty_step
        this.tradable = new MarginInstrumentsInstrumentsListV1Tradable(msg.tradable.from, msg.tradable.to)
    }
}

class MarginInstrumentsInstrumentsListV1Tradable {
    constructor(public from: number, public to: number) {
    }
}

class ChatRoomResponse {
    rooms: ChatRoom[] = []

    constructor(data: any) {
        if (data.isSuccessful && data.data && Array.isArray(data.data)) {
            for (const item of data.data) {
                this.rooms.push(new ChatRoom(item))
            }
        }
    }
}

class CallRequestChatRoom implements Request<ChatRoomResponse> {
    messageName() {
        return 'sendMessage'
    }

    messageBody() {
        return {
            name: 'request-chat-room',
            version: '1.0'
        }
    }

    createResponse(data: any): ChatRoomResponse {
        return new ChatRoomResponse(data)
    }

    resultOnly(): boolean {
        return false
    }
}

class SubscribeChatMessagePublicGenerated implements SubscribeRequest<ChatMessageEvent> {
    constructor(private readonly roomId: string) {
    }

    messageName() {
        return 'subscribeMessage'
    }

    messageBody() {
        return {
            name: 'chat-message-public-generated',
            version: '1.0',
            params: {
                routingFilters: {
                    room_id: this.roomId
                }
            }
        }
    }

    eventMicroserviceName() {
        return 'chat'
    }

    eventName() {
        return 'chat-message-public-generated'
    }

    createEvent(data: any): ChatMessageEvent {
        return new ChatMessageEvent(data)
    }
}
