# Stagent

Stagent is a browser automation server and CLI built with [Playwright](https://playwright.dev/) and [Express](https://expressjs.com/), designed for both agent and human interaction. It allows you to control a browser instance via HTTP API or command-line, supporting navigation, scraping, session management, and more.

## Features

- Control Chromium or Firefox browsers programmatically
- API for browser actions (navigate, click, type, scrape, screenshot, etc.)
- Session management (save, view, clear browser state)
- Human-friendly HTML API documentation
- CLI tool for invoking API endpoints directly
- Automatic toolbar injection for browser sessions

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) runtime

### Installation

Clone the repository and install dependencies:

```sh
bun install
```

Install the scripts to `~/.local/bin`

```sh
./install.sh
```

### Running the Server

Start the browser automation server:

```sh
stagent-server [port] [browserType]
# or
bun stagent-server [port] [browserType]
```

- `port` (optional): Port for the Express server (default: 3000)
- `browserType` (optional): `chromium` or `firefox` (default: `firefox`)

Example:

```sh
stagent-server 3000 chromium
bun stagent-server 3000 chromium
```

### Using the CLI

Interact with the server via CLI:

```sh
stagent <command> [params]
# or
bun stagent <command> [params]
```

Example:

```sh
stagent goto https://example.com
stagent getText
stagent screenshot
```

See all available commands:

```sh
stagent help-full
```

## API Endpoints

The server exposes a variety of endpoints for browser control, including:

- `POST /goto` — Navigate to a URL
- `GET /get/text` — Get page text
- `GET /get/html` — Get page HTML
- `GET /get/links` — List all links
- `GET /get/elements` — Get elements by selector
- `GET /get/inputs` — List input fields
- `POST /click` — Click an element
- `POST /type` — Type into an element
- `POST /search` — Search via DuckDuckGo
- `POST /screenshot` — Take a screenshot
- `POST /evaluate` — Run custom JS in page context
- `POST /save` — Save browser session state
- `GET /storage-view` — View saved session state
- `GET /storage-clear` — Clear session state
- `POST /close` — Close the browser

For a full list and documentation, visit `http://localhost:3000/human` after starting the server.

## Toolbar

When the server starts, a toolbar is injected into the browser page, providing quick access to session management actions.

## Development

- Main server: [`stagent-server.ts`](./stagent-server.ts)
- CLI tool: [`stagent.ts`](./stagent.ts)
- Endpoints definition: [`endpoints.ts`](./endpoints.ts) (not shown here)

