/**
 * Global type declarations for wallet providers
 */

interface EthereumProvider {
  isMetaMask?: boolean;
  request: (args: { method: string; params?: any[] }) => Promise<any>;
  on: (event: string, handler: (...args: any[]) => void) => void;
  removeListener: (event: string, handler: (...args: any[]) => void) => void;
}

interface Window {
  ethereum?: EthereumProvider;
  hashpack?: any;
  blade?: any;
  chrome?: any;
}

declare global {
  interface Window {
    ethereum?: EthereumProvider;
    hashpack?: any;
    blade?: any;
    chrome?: any;
  }
}

export {};
