# 5-Minute OIDC Identity Provider Quickstart (Auth0 or Okta Free Tier)

Every hosted server in this repository authenticates each user through the OIDC identity provider configured on your Alter app. The MCP server itself **never holds your IdP client secret or any provider token**.

If you already run Okta, Microsoft Entra ID, Auth0, WorkOS, or Clerk in production, connect that tenant directly in the [Alter portal](https://portal.alterauth.com) (see [Alter identity provider docs](https://docs.alterauth.com/admin/identity-provider)). If you want a fast sandbox to test two-user isolation (`alice` and `bob`) in under 5 minutes, use either free tier below.

## Option A: Auth0 Free Tier (~3 minutes)

1. Sign in to [manage.auth0.com](https://manage.auth0.com) and go to **Applications → Create Application**.
2. Name it `Alter MCP` and choose **Regular Web Applications**.
3. Under **Settings**, copy:
   - **Domain** (your OIDC Issuer URL is `https://<your-domain>/`)
   - **Client ID**
   - **Client Secret**
4. In the [Alter portal](https://portal.alterauth.com), open your app → **Identity Provider**, select **Auth0 / OIDC**, and paste the Issuer URL, Client ID, and Client Secret.
5. Copy the **Redirect URI** shown in Alter and paste it into Auth0 under **Allowed Callback URLs**, then save.
6. Create two test users in Auth0 (**User Management → Users**), e.g. `alice@demo.local` and `bob@demo.local`, so you can verify two-user isolation against the same hosted MCP Worker.

## Option B: Okta Free Developer Edition (~4 minutes)

1. Sign in to your Okta Admin Console and go to **Applications → Applications → Create App Integration**.
2. Choose **OIDC - OpenID Connect** and **Web Application**.
3. Copy the **Issuer URL** (e.g., `https://<your-okta-domain>/oauth2/default`), **Client ID**, and **Client Secret**.
4. In the [Alter portal](https://portal.alterauth.com), open your app → **Identity Provider**, configure OIDC with those values, and copy Alter's **Redirect URI**.
5. Paste Alter's Redirect URI into Okta's **Sign-in redirect URIs**, assign two test users (or **Everyone** in your dev org), and save.

## Lock Down Access on Your Hosted Worker

When deploying any server in `packages/*-mcp` to Cloudflare Workers, set `ALLOWED_USERS` to restrict who can sign in:

```bash
# Allow specific verified emails, user IDs, or a whole verified company domain:
npx wrangler secret put ALLOWED_USERS
# Example value: @yourcompany.com
```

Need help wiring this up with your production Okta or Entra ID tenant (plus SIEM audit streaming or an on-prem vault)? [Book a 20-minute architecture review](https://alterauth.com?utm_source=github&utm_medium=docs&utm_campaign=multi-user-mcp-servers) or email [founders@alterauth.com](mailto:founders@alterauth.com).
