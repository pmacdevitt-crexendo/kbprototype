/**
 * The app's SDK handle, for code that runs outside a component. A declared
 * action's `onClick` gets page state but no SDK handle, so the side-panel
 * fallback reads it from here. App.tsx sets it once `useRemoteApp` returns.
 */
import type { RemoteAppSDK } from '@netsapiens/flow-sdk';

export const appSdk: { current: RemoteAppSDK | null } = { current: null };
