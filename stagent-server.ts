#!/usr/bin/env bun

import express, { Request, Response, RequestHandler } from 'express';
import { chromium, firefox, Browser, Page } from 'playwright';
import fs from 'fs';
import { Endpoint, endpoints } from './endpoints';

type BrowserType = 'chromium' | 'firefox';

class Stage {
  private app = express();
  private browserType: BrowserType = 'firefox'; // Default to Firefox for better stealth
  private browser!: Browser;
  private page!: Page;
  private port = 3000;
  private endpoints: Endpoint[] = [];

  constructor(port?: number, browserType?: BrowserType) {
    if (port) this.port = port;
    if (browserType) this.browserType = browserType;
    this.app.use(express.json());

    // Logging middleware
    this.app.use((req, res, next) => {
      console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
      if (req.body && Object.keys(req.body).length > 0) {
        console.log('Request body:', req.body);
      }
      res.on('close', () => {
        if (!res.writableEnded) {
          console.log(`Client disconnected during ${req.method} ${req.originalUrl}`);
        }
      });
      next();
    });

    this.setupEndpoints();
  }

  private handlerGetText = async (req: Request, res: Response) => {
    try {
      const text = await this.page.evaluate(() => document.body.innerText);
      res.json({ text });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  private handlerGetHTML = async (req: Request, res: Response) => {
    try {
      const html = await this.page.evaluate(() => document.documentElement.outerHTML);
      res.json({ html });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  private handlerGetLinks = async (req: Request, res: Response) => {
    try {
      const links = await this.page.evaluate(() => {
        return Array.from(document.querySelectorAll('a')).map(a => a.href);
      });
      res.json({ links });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  private handlerGetElements = async (req: Request, res: Response) => {
    const { selector } = req.query;
    if (!selector || typeof selector !== 'string') return res.status(400).json({ error: 'Missing or invalid selector' });
    try {
      const elements = await this.page.evaluate((sel) => {
        return Array.from(document.querySelectorAll(sel)).map(el => ({
          tag: el.tagName,
          text: el.textContent?.trim() || '',
          html: el.outerHTML
        }));
      }, selector);
      res.json({ elements });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  private handlerGetInputs = async (req: Request, res: Response) => {
    try {
      const inputs = await this.page.evaluate(() => {
        return Array.from(document.querySelectorAll('input, textarea, select')).map(el => ({
          tag: el.tagName,
          type: el.getAttribute('type') || '',
          name: el.getAttribute('name') || '',
          value: (el as HTMLInputElement).value || ''
        }));
      });
      res.json({ inputs });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  private handlerGoto = async (req: Request, res: Response) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'Missing url' });
    try {
      await this.page.goto(url);
      res.json({ status: 'ok', url });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  private handlerBack = async (req: Request, res: Response) => {
    try {
      await this.page.goBack();
      res.json({ status: 'ok' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  private handlerForward = async (req: Request, res: Response) => {
    try {
      await this.page.goForward();
      res.json({ status: 'ok' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  // Builds a DuckDuckGo search URL for a given query and navigates to it
  private handlerSearch = async (req: Request, res: Response) => {
    const { query } = req.body;
    if (!query) return res.status(400).json({ error: 'Missing query' });
    const searchUrl = `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
    try {
      await this.page.goto(searchUrl);
      res.json({ status: 'ok', searchUrl });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  private handlerScreenshot = async (req: Request, res: Response) => {
    const path = `/tmp/ws-screenshot-${Date.now()}.png`;
    try {
      await this.page.screenshot({ path });
      res.json({ status: 'ok', path });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };
  private handlerClick = async (req: Request, res: Response) => {
    const { selector } = req.body;
    if (!selector) return res.status(400).json({ error: 'Missing selector' });
    // Ensure the selector exists before trying to click
    const element = await this.page.$(selector);
    if (!element) return res.status(404).json({ error: 'Element not found! Try listing the elements with `/get/html`' });
    try {
      await this.page.click(selector);
      res.json({ status: 'ok', selector });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  private handlerType = async (req: Request, res: Response) => {
    const { selector, text } = req.body;
    if (!selector || text === undefined) return res.status(400).json({ error: 'Missing selector or text' });
    // Ensure the selector exists before trying to type
    const element = await this.page.$(selector);
    if (!element) return res.status(404).json({ error: 'Element not found! Try listing the elements with `/get/html`' });
    try {
      await this.page.type(selector, text);
      res.json({ status: 'ok', selector, text });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  private HandlerEvaluate = async (req: Request, res: Response) => {
    const { script } = req.body;
    if (!script) return res.status(400).json({ error: 'Missing script' });
    try {
      const result = await this.page.evaluate(script);
      res.json({ status: 'ok', result });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  // This is for agent use so it should not show the 
  // endpoints which are marked as humanOnly in the list
  private handlerEndpoints = (req: Request, res: Response) => {
    res.json({ endpoints: this.endpoints.filter(r => !r.humanOnly) });
  };

  private handlerClose = async (req: Request, res: Response) => {
    try {
      await this.browser.close();
      res.json({ status: 'ok', message: 'Browser closed' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  private handlerSave = async (req: Request, res: Response) => {
    try {
      await this.page.context().storageState({ path: './storageState.json' });
      res.json({ status: 'ok', message: 'Storage state saved to disk.' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  // Return the current storage JSON file content (for debugging purposes)
  // storageState.json 
  private handleStorageGet = async (req: Request, res: Response) => {
    try {
      const storageState = fs.readFileSync('./storageState.json', 'utf-8');
      res.type('text/plain').send(JSON.stringify(JSON.parse(storageState), null, 2));
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  };

  // Clear the storage state by deleting the storageState.json file
  private handlerStorageClear = async (req: Request, res: Response) => {
    try {
      if (fs.existsSync('./storageState.json')) {
        fs.rmSync('./storageState.json');
        // Clear the actual browser context storage as well by creating a new context without the storageState option and replacing the current page's context
        const curUrl = this.page.url();
        const newContext = await this.browser.newContext({ colorScheme: 'dark' });
        const newPage = await newContext.newPage();
        await newPage.goto(curUrl);
        await this.page.close();
        await this.injectToolbar(newContext); // Re-inject toolbar into the new context
        this.page = newPage;
        res.json({ status: 'ok', message: 'Storage state cleared.' });
      } else {
        res.json({ status: 'ok', message: 'No storage state to clear.' });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  private handlerHuman = async (req: Request, res: Response) => {
    // Sort endpoints alphabetically by path
    const sortedEndpoints = [...this.endpoints].sort((a, b) =>
      a.path.localeCompare(b.path)
    );

    // Build anchor links for all endpoints
    const endpointLinks = sortedEndpoints
      .map(
        (endpoint) =>
          `<li><a href="#${endpoint.method}-${endpoint.path.replace(
            /\W/g,
            ''
          )}">${endpoint.method} ${endpoint.path}</a></li>`
      )
      .join('');

    // Build endpoint sections with anchors
    const endpointSections = sortedEndpoints
      .map(
        (endpoint) => `
        <section id="${endpoint.method}-${endpoint.path.replace(/\W/g, '')}" style="margin-bottom: 2em;">
          <h2>${endpoint.method} ${endpoint.path}</h2>
          <p>${endpoint.description}</p>
          ${endpoint.params.length > 0
            ? `<ul>${endpoint.params
              .map(
                (p) =>
                  `<li><strong>${p.name}</strong>: ${p.type}</li>`
              )
              .join('')}</ul>`
            : ''
          }
        </section>
      `
      )
      .join('');

    res.send(`
    <h1>Welcome to the Stagent API</h1>
    <p>This API allows you to control a browser instance using Playwright. Below are the available endpoints:</p>
    <h3>Endpoints</h3>
    <ul>
      ${endpointLinks}
    </ul>
    ${endpointSections}
    <style>
      body {
        font-family: Arial, sans-serif;
        background-color: #121212;
        color: #e0e0e0;
        padding: 20px;
      }
      h1 {
        color: #bb86fc;
      }
      h2 {
        color: #03dac6;
        margin-bottom: 0.2em;
      }
      h3 {
        color: #bb86fc;
        margin-top: 2em;
      }
      section {
        border-bottom: 1px solid #333;
        padding-bottom: 1em;
      }
      ul {
        margin-top: 0.5em;
      }
      li {
        margin-left: 1em;
      }
      a {
        color: #03dac6;
      }
    </style>
  `);
  }

  private injectToolbar = async (context: any) => {
    const port = this.port;
    console.log('Injecting toolbar with port:', port);
    await context.addInitScript((toolbarPort: number) => {
      function injectToolbar() {
        if (document.getElementById('__ws_toolbar')) return;

        const toolbar = document.createElement('div');
        toolbar.id = '__ws_toolbar';
        toolbar.style.position = 'fixed';
        toolbar.style.top = '0';
        toolbar.style.left = '0';
        toolbar.style.width = '100%';
        toolbar.style.height = '48px';
        toolbar.style.background = '#222';
        toolbar.style.color = '#fff';
        toolbar.style.display = 'flex';
        toolbar.style.alignItems = 'center';
        toolbar.style.zIndex = '99999';
        toolbar.style.boxShadow = '0 2px 8px rgba(0,0,0,0.15)';
        toolbar.style.padding = '0 16px';
        toolbar.style.gap = '12px';

        // Title
        const title = document.createElement('div');
        title.textContent = 'Stagent Toolbar';
        title.style.fontSize = '16px';
        title.style.fontWeight = 'bold';
        toolbar.appendChild(title);

        // Demo buttons
        const actions = [
          {
            label: 'Save Session', onClick: () => {
              alert('Saving storage state to disk...');
              fetch(`http://localhost:${toolbarPort}/save`, { method: 'POST' })
                .then(_ => alert('Storage state saved to disk!'))
                .catch(e => alert('Failed: ' + e));
            }
          },
          {
            label: 'View Session', onClick: () => {
              window.location.href = `http://localhost:${toolbarPort}/storage-view`;
            }
          },
          {
            label: 'Clear Session', onClick: () => {
              fetch(`http://localhost:${toolbarPort}/storage-clear`, { method: 'GET' })
                .then(() => {
                  alert('Session cleared. The page will now refresh.');
                  window.location.reload();
                })
                .catch(e => alert('Failed: ' + e));
            }
          },
          {
            label: 'Close Browser', onClick: () => {
              fetch(`http://localhost:${toolbarPort}/close`, { method: 'POST' })
                .then(_ => alert('Browser closed! If the page does not close, please close it manually.'))
                .catch(e => alert('Failed: ' + e));
            }
          },
        ];

        actions.forEach(action => {
          const btn = document.createElement('button');
          btn.textContent = action.label;
          btn.style.marginRight = '8px';
          btn.style.padding = '6px 14px';
          btn.style.background = '#aa33aa';
          btn.style.color = '#FFF';
          btn.style.border = 'none';
          btn.style.borderRadius = '4px';
          btn.style.fontSize = '15px';
          btn.style.cursor = 'pointer';
          btn.onclick = action.onClick;
          toolbar.appendChild(btn);
        });

        document.body.appendChild(toolbar);

        // Displace page content
        document.body.style.paddingTop = '48px';
      }

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', injectToolbar);
      } else {
        injectToolbar();
      }

      // Re-inject if removed (e.g., SPA navigation)
      const observer = new MutationObserver(() => {
        if (!document.getElementById('__ws_toolbar')) injectToolbar();
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }, port);
  }

  private setupEndpoints() {
    //
    // Data retrieval endpoints
    //

    const addEndpoint = (
      endpoint: Endpoint,
      handler: RequestHandler,
    ) => {
      switch (endpoint.method.toUpperCase()) {
        case 'GET':
          this.app.get(endpoint.path, handler);
          break;
        case 'POST':
          this.app.post(endpoint.path, handler);
          break;
        default:
          throw new Error(`Unsupported method: ${endpoint.method}`);
      }
      this.endpoints.push(endpoint);
    };

    addEndpoint(
      endpoints.search,
      this.handlerSearch,
    );

    addEndpoint(
      endpoints.screenshot,
      this.handlerScreenshot,
    );

    addEndpoint(
      endpoints.getText,
      this.handlerGetText,
    );

    addEndpoint(
      endpoints.getHTML,
      this.handlerGetHTML,
    );

    addEndpoint(
      endpoints.getLinks,
      this.handlerGetLinks,
    );

    addEndpoint(
      endpoints.getElements,
      this.handlerGetElements,
    );

    addEndpoint(
      endpoints.getInputs,
      this.handlerGetInputs,
    );

    // Action endpoints
    addEndpoint(
      endpoints.goto,
      this.handlerGoto,
    );

    addEndpoint(
      endpoints.back,
      this.handlerBack,
    );

    addEndpoint(
      endpoints.forward,
      this.handlerForward,
    );

    addEndpoint(
      endpoints.click,
      this.handlerClick,
    );

    addEndpoint(
      endpoints.type,
      this.handlerType,
    );

    addEndpoint(
      endpoints.evaluate,
      this.HandlerEvaluate,
    );

    addEndpoint(
      endpoints.endpoints,
      this.handlerEndpoints,
    );

    // Non registered endpoints handlers (hidden utility routes)
    addEndpoint(
      endpoints.save,
      this.handlerSave,
    );

    addEndpoint(
      endpoints.storageView,
      this.handleStorageGet,
    );

    addEndpoint(
      endpoints.storageClear,
      this.handlerStorageClear,
    );

    addEndpoint(
      endpoints.close,
      this.handlerClose,
    );

    // Endpoint to help humans understand how to use the API
    addEndpoint(
      endpoints.human,
      this.handlerHuman,
    );
  }

  public async start() {
    if (this.browserType === 'chromium') {
      console.log('Launching Chromium browser...');
      this.browser = await chromium.launch({ headless: false, args: [] });
    } else {
      console.log('Launching Firefox browser...');
      this.browser = await firefox.launch({ headless: false, args: [] });
    }

    // Load storage state if it exists
    const storageStatePath = './storageState.json';
    let contextOptions: any = { colorScheme: 'dark' };
    if (fs.existsSync(storageStatePath)) {
      contextOptions.storageState = storageStatePath;
      console.log('Loaded storage state from disk.');
    }
    const context = await this.browser.newContext(contextOptions);
    this.page = await context.newPage();

    // Handle unexpected dialogs (alerts, confirms, prompts)
    this.page.on('dialog', async dialog => {
      console.log('Dialog:', dialog.message());
      await dialog.accept(); // or dialog.dismiss();
    });

    // Disallow new tabs/popups
    context.on('page', (newPage) => {
      if (newPage !== this.page) {
        newPage.close();
        console.log('Blocked and closed a new tab/popup');
      }
    });

    this.app.listen(this.port, async () => {
      console.log(`Express server listening on \nhttp://localhost:${this.port}\n`);
      await this.page.goto(`http://localhost:${this.port}/`);
    });

    // Create toolbar
    await this.injectToolbar(context);

    // Close browser on SIGINT/SIGTERM
    const handleShutdown = async () => {
      try {
        if (this.browser && this.browser.isConnected()) {
          await this.browser.close();
        }
      } catch (e) {
        console.error('Error during shutdown:', e);
      } finally {
        process.exit(0);
      }
    };
    process.on('SIGINT', handleShutdown);
    process.on('SIGTERM', handleShutdown);

    // If the browser is closed, shut down the server
    this.browser.on('disconnected', async () => {
      console.log('Browser closed, shutting down server');
      process.exit(0);
    });
  }
}

(async () => {
  const port = process.argv[2] ? parseInt(process.argv[2]) : undefined;
  const browserChoice = process.argv[3] ? process.argv[3].toLowerCase() : 'firefox';
  const server = new Stage(port, browserChoice as BrowserType);
  await server.start();
})();
