import '@testing-library/jest-dom';
import { vi, beforeAll, afterAll, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { server } from './msw-handlers';

// ============ GLOBAL TEST SETUP ============
// Mock browser APIs that aren't available in happy-dom/jsdom
beforeAll(() => {
  // Mock IntersectionObserver
  global.IntersectionObserver = vi.fn().mockImplementation(() => ({
    observe: vi.fn(),
    unobserve: vi.fn(),
    disconnect: vi.fn(),
  }));

  // Mock ResizeObserver
  global.ResizeObserver = vi.fn().mockImplementation(() => ({
    observe: vi.fn(),
    unobserve: vi.fn(),
    disconnect: vi.fn(),
  }));

  // Mock matchMedia
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });

  // Mock scrollTo
  window.scrollTo = vi.fn();

  // Mock localStorage
  const localStorageMock = {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
    clear: vi.fn(),
  };
  Object.defineProperty(window, 'localStorage', {
    value: localStorageMock,
    writable: true,
  });

  // Mock sessionStorage
  const sessionStorageMock = {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
    clear: vi.fn(),
  };
  Object.defineProperty(window, 'sessionStorage', {
    value: sessionStorageMock,
    writable: true,
  });

  // Mock crypto.randomUUID
  Object.defineProperty(global, 'crypto', {
    value: {
      randomUUID: () => 'test-uuid-' + Math.random().toString(36).substr(2, 9),
    },
    writable: true,
  });

  // Start MSW server
  server.listen({ onUnhandledRequest: 'warn' });
});

// ============ CLEANUP AFTER EACH TEST ============
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  server.resetHandlers();
});

// ============ GLOBAL TEARDOWN ============
afterAll(() => {
  server.close();
});

// ============ CASTRAVISION-SPECIFIC MOCKS ============
// Mock video element for streaming tests
HTMLVideoElement.prototype.play = vi.fn().mockResolvedValue(undefined);
HTMLVideoElement.prototype.pause = vi.fn();
HTMLVideoElement.prototype.load = vi.fn();
Object.defineProperty(HTMLVideoElement.prototype, 'paused', { value: true, writable: true });
Object.defineProperty(HTMLVideoElement.prototype, 'currentTime', { value: 0, writable: true });
Object.defineProperty(HTMLVideoElement.prototype, 'duration', { value: 100, writable: true });
Object.defineProperty(HTMLVideoElement.prototype, 'ended', { value: false, writable: true });

// Mock MediaSource for MSE streaming tests
global.MediaSource = vi.fn().mockImplementation(() => ({
  addSourceBuffer: vi.fn().mockReturnValue({
    appendBuffer: vi.fn(),
    abort: vi.fn(),
    updating: false,
    timestampOffset: 0,
  }),
  removeSourceBuffer: vi.fn(),
  sourceBuffers: [],
  activeSourceBuffers: [],
  readyState: 'open',
  duration: NaN,
}));
MediaSource.isTypeSupported = vi.fn().mockReturnValue(true);

// Mock WebRTC
global.RTCPeerConnection = vi.fn().mockImplementation(() => ({
  createOffer: vi.fn().mockResolvedValue({ type: 'offer', sdp: 'mock-sdp' }),
  createAnswer: vi.fn().mockResolvedValue({ type: 'answer', sdp: 'mock-sdp' }),
  setLocalDescription: vi.fn().mockResolvedValue(undefined),
  setRemoteDescription: vi.fn().mockResolvedValue(undefined),
  addIceCandidate: vi.fn().mockResolvedValue(undefined),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  close: vi.fn(),
  connectionState: 'connected',
  iceConnectionState: 'connected',
  signalingState: 'stable',
}));
global.RTCSessionDescription = vi.fn().mockImplementation((init) => init);
global.RTCIceCandidate = vi.fn().mockImplementation((init) => init);

// Mock WebSocket for real-time updates
global.WebSocket = vi.fn().mockImplementation(() => ({
  send: vi.fn(),
  close: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  readyState: 1, // OPEN
  onopen: null,
  onclose: null,
  onmessage: null,
  onerror: null,
}));

// Mock navigator.mediaDevices for camera/mic access
Object.defineProperty(navigator, 'mediaDevices', {
  value: {
    getUserMedia: vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: vi.fn() }],
    }),
    enumerateDevices: vi.fn().mockResolvedValue([
      { kind: 'videoinput', deviceId: 'camera-1', label: 'Test Camera' },
      { kind: 'audioinput', deviceId: 'mic-1', label: 'Test Microphone' },
    ]),
  },
  writable: true,
});

// Mock performance.now for latency measurements
const originalPerformanceNow = performance.now;
let mockTime = 0;
performance.now = vi.fn(() => {
  mockTime += 16.67; // ~60fps
  return mockTime;
});

// Reset mock time helper
export const resetMockTime = () => {
  mockTime = 0;
};