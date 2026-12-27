/** An address on this install. */
const at = (path: string) => new URL(path, process.env.PUBLIC_URL || 'http://localhost:3000').href

/** What an app connects to, and what its tokens are for. */
export const mcpUrl = () => at('/mcp')
/** This install, with no slash at the end. */
export const issuer = () => new URL(at('/')).origin

export const protectedResource = () => ({
  resource: mcpUrl(),
  resource_name: 'Site Answers',
  authorization_servers: [issuer()],
  bearer_methods_supported: ['header'],
})

export const authorizationServer = () => ({
  issuer: issuer(),
  authorization_endpoint: at('/oauth/authorize'),
  token_endpoint: at('/oauth/token'),
  registration_endpoint: at('/oauth/register'),
  revocation_endpoint: at('/oauth/revoke'),
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code', 'refresh_token'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  revocation_endpoint_auth_methods_supported: ['none'],
  client_id_metadata_document_supported: true,
  authorization_response_iss_parameter_supported: true,
})
