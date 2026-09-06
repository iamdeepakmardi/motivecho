# Dodo Payments MCP & API Reference

Dodo Payments provides official Model Context Protocol (MCP) servers and tools to allow AI assistants to query documentation and perform billing actions directly.

---

## 1. Available MCP Servers

### A. Dodo Knowledge MCP (`dodo-knowledge`)
* **Purpose**: Semantic search across Dodo Payments API reference, SDK documentation, billing guides, and frameworks.
* **Authentication**: None required (public knowledge base).
* **Transport**: Streamable HTTP (`/mcp`) or `mcp-remote`.
* **Primary Tool**:
  * `search_docs`: Searches documentation with semantic matching.
    * `query` (string, required): Detailed search query (mentioning framework, endpoint, or feature).
    * `limit` (number, optional): Result count (default 10, max 20).

### B. Dodo Payments API MCP (`dodopayments`)
* **Purpose**: Code-mode execution for managing payments, subscriptions, customers, refunds, and licenses.
* **Authentication**: `DODO_PAYMENTS_API_KEY` and `DODO_PAYMENTS_WEBHOOK_KEY`.
* **Transport**: Local stdio (`dodopayments-mcp@latest`) or remote SSE (`https://mcp.dodopayments.com/sse`).
* **Primary Tools**:
  * `execute`: Runs TypeScript code against a pre-authenticated SDK client (`client.checkoutSessions`, `client.subscriptions`, `client.customers`, etc.).
  * `search_docs`: Embedded SDK method documentation.

---

## 2. Configuration in Antigravity (`~/.gemini/config/mcp_config.json`)

Both servers are pre-configured in your global MCP configuration:

```json
{
  "mcpServers": {
    "dodo-knowledge": {
      "serverUrl": "https://knowledge.dodopayments.com/mcp"
    },
    "dodopayments": {
      "command": "npx",
      "args": ["-y", "dodopayments-mcp@latest"]
    }
  }
}
```

> **Note**: `dodopayments-mcp` automatically inherits `DODO_PAYMENTS_API_KEY` and `DODO_PAYMENTS_WEBHOOK_KEY` from your shell or workspace environment.

---

## 3. Alternative Client Configurations

### Claude Desktop (`claude_desktop_config.json`)
```json
{
  "mcpServers": {
    "dodo-knowledge": {
      "command": "npx",
      "args": ["-y", "mcp-remote@latest", "https://knowledge.dodopayments.com/mcp"]
    },
    "dodopayments": {
      "command": "npx",
      "args": ["-y", "dodopayments-mcp@latest"],
      "env": {
        "DODO_PAYMENTS_API_KEY": "dodo_test_...",
        "DODO_PAYMENTS_WEBHOOK_KEY": "whsec_..."
      }
    }
  }
}
```

### Cursor (`~/.cursor/mcp.json`)
```json
{
  "mcpServers": {
    "dodo-knowledge": {
      "command": "npx",
      "args": ["-y", "mcp-remote@latest", "https://knowledge.dodopayments.com/mcp"]
    },
    "dodopayments": {
      "command": "npx",
      "args": ["-y", "dodopayments-mcp@latest"],
      "env": {
        "DODO_PAYMENTS_API_KEY": "dodo_test_...",
        "DODO_PAYMENTS_WEBHOOK_KEY": "whsec_..."
      }
    }
  }
}
```

---

## 4. Querying Dodo Knowledge Directly via CLI (Fallback)

If an MCP client is unavailable or you need to inspect documentation directly in terminal:

```bash
# 1. Initialize MCP session and grab session ID
SESSION_ID=$(curl -s -i -X POST https://knowledge.dodopayments.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"cli","version":"1.0"}}}' \
  | grep -i "mcp-session-id:" | tr -d '\r' | awk '{print $2}')

# 2. Call search_docs tool
curl -s -X POST https://knowledge.dodopayments.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "mcp-session-id: $SESSION_ID" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_docs","arguments":{"query":"<SEARCH_TERM>"}}}'
```
