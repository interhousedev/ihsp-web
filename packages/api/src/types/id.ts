// Identity — login app and account (backend § API contract → "Identity — OAuth token handler and login app",
// "Identity — account", Schemas, and the `POST /v1/id/me/step-up` addition).

import type { PageParams, PersonRef, Role } from "./common"

export type LoginInfo = {
  client_id: string
  client_name: string
  skip: boolean
  requires_second_factor: boolean
  redirect_to: string | null
}

export type LoginResult = {
  redirect_to: string | null
  /** `totp` (TODO(contract)): the authenticator app is asked for and `channels` is empty. */
  second_factor: { method: "otp" | "totp"; ticket: string; channels: ("telegram" | "email")[] } | null
  /** Set when an administrator chose the password and the deployment asks for a new one at login. */
  password_change?: { ticket: string } | null
  /**
   * TODO(contract): hand-written until the OpenAPI is regenerated. Set when the account is scheduled for deletion
   * (`deletes_on`, an ISO date): restore it or decline with the ticket.
   */
  restore?: { ticket: string; deletes_on: string } | null
}

export type LoginPasswordBody = { login_challenge: string; ticket: string; new_password: string }

/** TODO(contract): body of POST /v1/id/login/restore and /v1/id/login/restore/decline. */
export type LoginRestoreBody = { login_challenge: string; ticket: string }

/** Every MCP server of the backend (`/mcp/<server>`). */
export type McpServerName = "student" | "lms" | "admin" | "teacher" | "app" | "admission" | "library" | "librarian"

export type ConsentInfo = {
  client_id: string
  client_name: string
  verified: boolean
  redirect_domain: string
  server: McpServerName | null
  requested_scopes: string[]
  requires_otp: boolean
  redirect_to: string | null
}

export type ScopeCatalog = {
  servers: {
    server: McpServerName
    roles: Role[]
    scopes: { scope: string; tools: string[] }[]
    presets: { key: string; scopes: string[] }[]
  }[]
}

export type TelegramAccount = {
  telegram_user_id: number
  username: string | null
  otp_delivery: boolean
  blocked: boolean
  linked_at: string
}

export type UserPreferences = {
  locale: "uz" | "ru" | "en"
  theme: "system" | "light" | "dark"
  marks_enabled: boolean
  marks_types: ("lesson" | "midterm" | "final")[]
  marks_values: number[]
  marks_subject_ids: string[] | null
  alerts_drops: boolean
  alerts_gpa_below: number | null
  alerts_semester_mark_below: number | null
  alerts_mark_below: number | null
  notify_absences: boolean
  lessons_links_lead_min: number
  lessons_prompt_enabled: boolean
  mail_forward_to_telegram: boolean
  /** Web Push on the account's devices (each device is switched on in its own settings). */
  hide_photo_from_public: boolean
  notify_push: boolean
  /** Langfuse keeps the text of the general chat only (web and Telegram); other AI requests go without text. */
  limit_ai_tracing: boolean
  today_cards: string[]
  onboarding_dismissed: string[]
  /** The sp phone bottom bar: up to 4 destination ids, `null` until the user picks. */
  bottom_nav: string[] | null
  /** The LMS skin; `null` until the user picks one in the first-visit chooser. */
  lms_skin: "classic" | "playful" | null
  /** LMS reminders in Telegram the user switched on (all off by default). */
  lms_nudges: ("lms_review_due" | "lms_streak_at_risk" | "lms_deadline_soon")[]
  seen_marks_at: string | null
}

export type UserMe = {
  id: string
  login: string | null
  first_name: string
  last_name: string
  middle_name: string | null
  roles: Role[]
  status: string
  recovery_email: string | null
  otp_enabled: boolean
  otp_via_email: boolean
  emis_status: "active" | "needs_reauth" | null
  mailbox: string | null
  /** A link to the account's own photo; null when there is none. */
  photo_url: string | null
  preferences: UserPreferences
}

export type SessionItem = {
  id: string
  ip: string | null
  user_agent: string | null
  amr: string[]
  last_seen_at: string
  current: boolean
}

export type AuditItem = {
  id: string
  type: string
  ip: string | null
  user_agent: string | null
  actor: PersonRef | null
  created_at: string
  metadata: Record<string, unknown>
}

export type Connector = {
  id: string
  name: string
  server: McpServerName
  scopes: string[]
  /** Scopes granted after an OAuth token was issued; empty for token connectors. */
  extra_scopes: string[]
  course_ids: string[] | null
  kind: "token" | "oauth"
  token_prefix: string | null
  created_at: string | null
  last_used_at: string | null
  expires_at: string | null
  revoked_at: string | null
}

/** New MCP permissions offered for my connectors; decided here or from the Telegram buttons. */
export type ScopeOffer = {
  id: string
  release_id: string
  server: McpServerName
  read_scopes: string[]
  write_scopes: string[]
  connector_names: string[]
  expires_at: string
}
export type ScopeOfferDecision = {
  result: "granted" | "declined" | "already_decided" | "expired" | "not_available"
  connector_names: string[]
}

// --- Request bodies and small responses ---

export type LoginBody = {
  login_challenge: string
  /** An IHT login or an email. Send exactly one of `login` and `emis_id`. */
  login?: string
  /** A numeric EMIS login (5 to 12 digits); the server resolves it and never returns the login. */
  emis_id?: string
  password: string
  remember: boolean
}

export type LoginOtpRequestBody = { login_challenge: string; login: string }
/** `202` of the OTP request endpoint (always, ID-13). */
export type LoginOtpRequestResponse = { sent: true }
/** POST /v1/id/login/emis/resolve body: the numeric EMIS ID typed on the login page (5 to 12 digits). */
export type EmisLoginResolveBody = { emis_id: string }
/** `200` of the EMIS check endpoint: the EMIS ID is registered. `404` when it is not (no login is returned). */
export type EmisLoginResolved = { registered: true }
export type LoginOtpBody = { login_challenge: string; login: string; code: string; ticket?: string }

export type ConsentBody = {
  consent_challenge: string
  accept: boolean
  grant_scopes: string[]
  otp_code?: string
}
/** `POST /v1/id/consent/otp` (backend addition): the challenge names the user, so no bearer token is needed. */
export type ConsentOtpBody = { consent_challenge: string }

export type TelegramStatusBody = { init_data: string }
export type TelegramStatus = { linked: boolean; login: string | null }

/** `POST /v1/id/telegram/otp/request` (backend addition): `init_data` proves the caller instead of a Hydra challenge. */
export type TelegramOtpRequestBody = { init_data: string; login: string }

export type TelegramLoginBody = {
  init_data: string
  login: string
  password?: string
  otp_code?: string
}
/** `{linked: true, login}` or a `LoginResult` carrying the second factor step. */
export type TelegramLoginResult = { linked: true; login: string } | LoginResult

export type RecoveryPasswordRequestBody = { login_or_email: string }
export type RecoveryPasswordConfirmBody = {
  login_or_email: string
  code: string
  new_password: string
}
/** TODO(contract): one-time ticket redeemed by `POST /v1/id/login/ticket`. */
export type RecoveryPasswordConfirmResponse = { login_ticket: string }
/** TODO(contract): `POST /v1/id/login/ticket`. */
export type LoginTicketBody = { login_challenge: string; ticket: string }
export type RecoveryOtpRequestBody = { login: string }
export type RecoveryOtpConfirmBody = { login: string; code: string }
export type RecoveryOtpConfirmResponse = { effective_at: string }
export type RecoveryOtpCancelBody = { request_id: string }
export type RecoveryLoginBody = { email: string }

export type ActivationInfo = {
  first_name: string
  last_name: string
  /** Null until the account has a login. */
  login: string | null
  /** Administration accounts: OTP is switched on (by email) when the activation is completed. */
  requires_otp: boolean
}
export type ActivationEmailBody = { email: string }
export type ActivationBody = { password: string; email: string; email_code: string }

export type UserPreferencesPatch = Partial<UserPreferences>
export type PasswordChangeBody = { current_password: string; new_password: string }
export type TelegramPatchBody = { otp_delivery: boolean }
export type OtpEnableBody = { via_email: boolean }
export type OtpEnableConfirmBody = { code: string }
export type OtpDisableBody = { password: string }
export type EmailChangeBody = { password: string; new_email: string }
export type EmailChangeConfirmBody = { code: string }
export type ActivityParams = Pick<PageParams, "cursor" | "limit">

export type ConnectorCreateBody = {
  server: McpServerName
  name: string
  scopes: string[]
  course_ids?: string[]
  expires_in_days: number
  otp_code?: string
}
/** `token` is shown to the user once. */
export type ConnectorCreated = { connector: Connector; token: string }

export type PersonalTokenScope =
  | "me:read"
  | "me:write"
  | "admission:read"
  | "admission:memory"
  | "admission:docs"
  | "admission:documents"
  | "admission:catalog"

/** A personal access token (`ihsp_pat_…`) for scripts; only the prefix is stored readable. */
export type PersonalToken = {
  id: string
  name: string
  prefix: string
  scopes: string[]
  created_at: string
  expires_at: string
  last_used_at: string | null
  revoked_at: string | null
}
export type PersonalTokenCreateBody = {
  name: string
  scopes: PersonalTokenScope[]
  expires_in_days: 30 | 90 | 365
  otp_code?: string | null
}
/** `token` is shown to the user once. */
export type PersonalTokenCreated = { personal_token: PersonalToken; token: string }

export type EmisPasswordBody = { emis_password: string }
export type EmisPasswordResponse = { emis_status: "active" | "needs_reauth" }

export type DeleteAccountBody = { password: string; otp_code?: string }
/** The erasure request that waits for an administrator's review. */
export type DeleteAccountResponse = { request_id: string; status: string }

// --- MCP setup wizard (GET /v1/id/me/mcp-setup/{service}, /v1/id/me/mcp-clients) ---

export type McpSetupService = "chatgpt" | "gemini" | "claude" | "custom"
export type McpSetupAuthMode = "oauth_dcr" | "oauth_client" | "static_token"
export type McpSetupAvailability = "available" | "limited" | "plan_gated"
export type McpSetupServer = McpServerName

/** Everything a client configured by hand needs. */
export type OAuthSettingsResponse = {
  issuer: string
  discovery_url: string
  authorization_endpoint: string
  token_endpoint: string
  revocation_endpoint: string
  registration_endpoint: string
  jwks_uri: string
  protected_resource_metadata_url: string
  resource: string
  audience: string
  scopes: string[]
  client_scopes: string
  code_challenge_method: string
  grant_types: string[]
  response_types: string[]
  token_endpoint_auth_methods: string[]
  redirect_uris: string[]
  redirect_uri_patterns: string[]
  own_client_route: string
}

/** What the user enters. `notes` are machine codes the web app translates. */
export type McpSetupResponse = {
  service: McpSetupService
  server: McpSetupServer
  server_url: string
  availability: McpSetupAvailability
  auth_modes: McpSetupAuthMode[]
  notes: string[]
  docs_url: string | null
  oauth: OAuthSettingsResponse | null
  token_route: string | null
}

/** A user's own OAuth client (never the secret). */
export type McpClientResponse = {
  client_id: string
  name: string
  redirect_uris: string[]
  server: McpSetupServer | null
  service: string | null
}

export type CreateMcpClientBody = {
  service: McpSetupService
  server: McpSetupServer
  redirect_uri: string
  name?: string | null
}

/** The client and its secret, shown once. */
/** POST /v1/id/me/mcp-setup/{service}: the pre-created client; `client_secret` is set only when this call created it. */
export type ProvisionedMcpSetupResponse = {
  client: McpClientResponse
  client_secret: string | null
  created: boolean
}

export type NewMcpClientResponse = {
  client: McpClientResponse
  client_secret: string
  token_endpoint_auth_method?: "client_secret_post"
}
