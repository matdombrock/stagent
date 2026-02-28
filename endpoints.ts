export type EndpointParams = {
  name: string;
  type: string;
};

export type Endpoint = {
  path: string;
  method: string;
  description: string;
  params: Array<EndpointParams>;
  humanOnly?: boolean;
};

type EndpointsList = {
  [key: string]: Endpoint;
};

export const endpoints: EndpointsList = {
  search: {
    path: '/search',
    method: 'POST',
    description: 'Perform a search on DuckDuckGo with the given query',
    params: [{ name: 'query', type: 'string' }]
  },
  screenshot: {
    path: '/screenshot',
    method: 'POST',
    description: 'Take a screenshot of the current page',
    params: []
  },
  getText: {
    path: '/get-text',
    method: 'GET',
    description: 'Get the inner text of the page body',
    params: []
  },
  getHTML: {
    path: '/get-html',
    method: 'GET',
    description: 'Get the full HTML of the page',
    params: []
  },
  getLinks: {
    path: '/get-links',
    method: 'GET',
    description: 'Get all links (hrefs) on the page',
    params: []
  },
  getElements: {
    path: '/get-elements',
    method: 'GET',
    description: 'Get all elements matching a CSS selector',
    params: [{ name: 'selector', type: 'string' }]
  },
  getInputs: {
    path: '/get-inputs',
    method: 'GET',
    description: 'Get all input, textarea, and select elements with their values',
    params: []
  },
  goto: {
    path: '/goto',
    method: 'POST',
    description: 'Navigate the browser to a specified URL',
    params: [{ name: 'url', type: 'string' }]
  },
  back: {
    path: '/back',
    method: 'POST',
    description: 'Go back in browser history',
    params: []
  },
  forward: {
    path: '/forward',
    method: 'POST',
    description: 'Go forward in browser history',
    params: []
  },
  click: {
    path: '/click',
    method: 'POST',
    description: 'Click an element on the page',
    params: [{ name: 'selector', type: 'string' }]
  },
  type: {
    path: '/type',
    method: 'POST',
    description: 'Type text into an element on the page',
    params: [
      { name: 'selector', type: 'string' },
      { name: 'text', type: 'string' }
    ]
  },
  evaluate: {
    path: '/evaluate',
    method: 'POST',
    description: 'Evaluate JavaScript in the page context',
    params: [{ name: 'script', type: 'string' }]
  },
  endpoints: {
    path: '/endpoints',
    method: 'GET',
    description: 'List all available API endpoints with their descriptions and parameters',
    params: []
  },
  save: {
    path: '/save',
    method: 'POST',
    description: 'Manually trigger saving the storage state to disk',
    params: [],
    humanOnly: true
  },
  storageView: {
    path: '/storage-view',
    method: 'GET',
    description: 'Get the current storage state JSON content (for debugging)',
    params: [],
    humanOnly: true
  },
  storageClear: {
    path: '/storage-clear',
    method: 'GET',
    description: 'Clear the storage state by deleting the storageState.json file and refreshing the page',
    params: [],
    humanOnly: true
  },
  close: {
    path: '/close',
    method: 'POST',
    description: 'Close the browser instance',
    params: [],
    humanOnly: true
  },
  human: {
    path: '/',
    method: 'GET',
    description: 'Human-friendly documentation of the API endpoints',
    params: [],
    humanOnly: true
  }
};
