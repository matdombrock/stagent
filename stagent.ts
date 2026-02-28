#!/usr/bin/env bun

import { endpoints } from './endpoints';
import { Command } from 'commander';

const program = new Command();
const SERVER_URL = process.env.STAGENT_URL || 'http://localhost:3000';

function getEndpointKeyByPath(path: string) {
  return Object.keys(endpoints).find(key => endpoints[key].path === path);
}

async function callEndpoint(endpointKey: string, params: Record<string, any>) {
  const endpoint = endpoints[endpointKey];
  if (!endpoint) {
    console.error(`Unknown endpoint: ${endpointKey}`);
    process.exit(1);
  }

  const url = SERVER_URL + endpoint.path;
  let response;
  try {
    if (endpoint.method === 'GET') {
      // For GET, use query params
      const query = endpoint.params
        .map(p => params[p.name] ? `${encodeURIComponent(p.name)}=${encodeURIComponent(params[p.name])}` : '')
        .filter(Boolean)
        .join('&');
      const fullUrl = query ? `${url}?${query}` : url;
      response = await fetch(fullUrl, { method: 'GET' });
    } else {
      // For POST, use JSON body
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    }
    const data = await response.json();
    console.log(JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Request failed:', err);
    process.exit(1);
  }
}

// Sort endpoints alphabetically by key
const sortedEndpoints = Object.fromEntries(
  Object.entries(endpoints).sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
);

// Dynamically add commands for each endpoint
Object.entries(sortedEndpoints).forEach(([key, endpoint]) => {
  if (endpoint.path === '/') return;

  // Build positional argument string
  const positionalArgs = endpoint.params.map(p => `<${p.name}>`).join(' ');

  const cmd = program
    .command(`${key} ${positionalArgs}`.trim())
    .description(endpoint.description);

  // Add named options
  // endpoint.params.forEach(param => {
  //   cmd.option(`--${param.name} <${param.type}>`, `${param.name} (${param.type})`);
  // });

  cmd.action((...args) => {
    // Commander passes options as last arg
    const options = args[args.length - 1];
    // Positional args come before options
    const params = {};
    endpoint.params.forEach((param, idx) => {
      // Prefer named option, fallback to positional
      params[param.name] = options[param.name] ?? args[idx];
    });
    callEndpoint(key, params);
  });
});

program
  .command('help-full')
  .description('Show full info for all commands, including params')
  .action(() => {
    Object.entries(sortedEndpoints).forEach(([key, endpoint]) => {
      if (endpoint.path === '/') return;
      console.log(`\nCommand: ${key}`);
      console.log(`  Description: ${endpoint.description}`);
      if (endpoint.params.length > 0) {
        console.log('  Params:');
        endpoint.params.forEach(param => {
          console.log(`    ${param.name} (${param.type})`);
        });
      } else {
        console.log('  Params: None');
      }
    });
  });

program.parse(process.argv);

