/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SOLANA_NETWORK?: string;
  readonly VITE_SOLANA_RPC_URL?: string;
  readonly VITE_SOLANA_PROGRAM_ID?: string;
  readonly VITE_PASANAKU_TEST_MINT?: string;
  readonly VITE_PASANAKU_TOKEN_LABEL?: string;
  readonly VITE_PASANAKU_TOKEN_DECIMALS?: string;
  readonly VITE_API_URL?: string;
  readonly VITE_DEMO_GROUP_ID?: string;
  readonly VITE_DEMO_MEMBER_WALLETS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
