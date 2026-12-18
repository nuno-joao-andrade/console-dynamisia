#!/usr/bin/env node
/**
 * Dynamisia MCP Stdio Bridge (JSON-RPC 2.0, zero external dependencies).
 *
 * Bridges standard MCP stdio clients (such as Claude Desktop or CLI hosts) to
 * the Dynamisia Customer API Streamable HTTP MCP endpoint (`/api/v1/mcp`).
 *
 * Environment variables:
 *   DYNAMISIA_API_URL        Base URL of Dynamisia Customer API (default: http://127.0.0.1:9000)
 *   DYNAMISIA_SESSION_TOKEN  Signed `dyna_sid` customer session token for scoped per-user auth
 */

import readline from 'node:readline';

const API_BASE = (process.env.DYNAMISIA_API_URL || 'http://127.0.0.1:9000').replace(/\/+$/, '');
const SESSION_TOKEN = (process.env.DYNAMISIA_SESSION_TOKEN || '').trim();
const MCP_ENDPOINT = `${API_BASE}/api/v1/mcp`;
const PROTOCOL_VERSION = '2024-11-05';
const SERVER_INFO = {
  name: 'dynamisia-mcp',
  version: '1.6.0',
};

function writeMessage(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

function makeRpcError(id, code, message, errorCode) {
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: {
      code,
      message,
      data: {
        error_code: errorCode,
      },
    },
  };
}

async function forwardToDynamisia(rpcRequest) {
  const headers = {
    'content-type': 'application/json',
    accept: 'application/json',
  };
  if (SESSION_TOKEN) {
    headers.authorization = `Bearer ${SESSION_TOKEN}`;
  }

  let res;
  try {
    res = await fetch(MCP_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(rpcRequest),
    });
  } catch (err) {
    process.stderr.write(`[dynamisia-mcp] Upstream connection failed: ${err?.message || err}\n`);
    return makeRpcError(
      rpcRequest.id,
      -32010,
      `Could not reach Dynamisia MCP endpoint at ${MCP_ENDPOINT}. Verify DYNAMISIA_API_URL is running.`,
      'upstream_unreachable'
    );
  }

  if (res.status === 202 || res.status === 204) {
    return null;
  }

  const rawText = await res.text();
  if (!rawText.trim()) {
    return null;
  }

  try {
    return JSON.parse(rawText);
  } catch {
    return makeRpcError(
      rpcRequest.id,
      -32011,
      `Unexpected non-JSON response from Dynamisia MCP endpoint (HTTP ${res.status}).`,
      'invalid_upstream_response'
    );
  }
}

async function handleLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;

  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch {
    writeMessage(makeRpcError(null, -32700, 'Malformed JSON-RPC message on stdin.', 'parse_error'));
    return;
  }

  const isNotification = msg.id === undefined || msg.id === null;

  // Handle initialize locally if upstream is offline so MCP handshake never stalls unexpectedly,
  // while still preferring upstream when reachable.
  if (msg.method === 'notifications/initialized') {
    await forwardToDynamisia(msg).catch(() => null);
    return;
  }

  if (msg.method === 'ping') {
    writeMessage({ jsonrpc: '2.0', id: msg.id, result: {} });
    return;
  }

  if (msg.method === 'initialize') {
    const upstream = await forwardToDynamisia(msg);
    if (upstream && upstream.result) {
      writeMessage(upstream);
    } else {
      writeMessage({
        jsonrpc: '2.0',
        id: msg.id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
          },
          serverInfo: SERVER_INFO,
        },
      });
    }
    return;
  }

  const supportedMethods = new Set([
    'tools/list',
    'tools/call',
    'resources/list',
    'resources/read',
  ]);
  if (!supportedMethods.has(msg.method)) {
    if (!isNotification) {
      writeMessage(
        makeRpcError(
          msg.id,
          -32601,
          `Unsupported MCP method '${msg.method}'.`,
          'method_not_found'
        )
      );
    }
    return;
  }

  const response = await forwardToDynamisia(msg);
  if (response && !isNotification) {
    writeMessage(response);
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

let queue = Promise.resolve();
rl.on('line', (line) => {
  queue = queue.then(() => handleLine(line)).catch((err) => {
    process.stderr.write(`[dynamisia-mcp] Unhandled error: ${err?.message || err}\n`);
  });
});

rl.on('close', () => {
  queue.finally(() => process.exit(0));
});
