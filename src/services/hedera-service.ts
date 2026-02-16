import { HashConnect } from 'hashconnect';
import {
    ContractCreateTransaction,
    FileCreateTransaction,
    FileAppendTransaction,
    Hbar,
    ContractCallQuery,
    ContractExecuteTransaction,
    LedgerId,
    AccountId
} from '@hashgraph/sdk';

// Detailed metadata structure based on dist/types.d.ts
interface DappMetadata {
    name: string;
    description: string;
    icons: string[];
    url: string;
}

const APP_METADATA: DappMetadata = {
    name: "PromptChain",
    description: "AI-Powered Smart Contract Generator",
    icons: ["https://promptchain.app/icon.png"],
    url: "https://promptchain.app"
};

class HederaService {
    private hashConnect: HashConnect | null = null;
    private pairingData: any = null;
    private initPromise: Promise<any> | null = null;

    constructor() {
        if (typeof window !== 'undefined') {
            try {
                this.hashConnect = new HashConnect(
                    LedgerId.TESTNET,
                    "748c69be564404cb925205b7ec8ad85c",
                    APP_METADATA,
                    true
                );
            } catch (e) {
                console.error("Failed to construct HashConnect", e);
            }
        }
    }

    async init() {
        if (typeof window === 'undefined') return null;

        if (!this.hashConnect) {
            this.hashConnect = new HashConnect(
                LedgerId.TESTNET,
                "748c69be564404cb925205b7ec8ad85c",
                APP_METADATA,
                true
            );
        }

        if (this.initPromise) return this.initPromise;

        this.initPromise = (async () => {
            try {
                await this.hashConnect!.init();
                console.log("HashConnect Initialized");

                this.hashConnect!.pairingEvent.on((data) => {
                    console.log("Paired:", data);
                    this.pairingData = data;
                });

                this.hashConnect!.connectionStatusChangeEvent.on((state) => {
                    console.log("Connection Status Changed:", state);
                });

                return true;
            } catch (error) {
                console.error("HashConnect Init Failed:", error);
                throw error;
            }
        })();

        return this.initPromise;
    }

    async connectToExtension() {
        if (typeof window === 'undefined') return;

        await this.init();

        if (this.hashConnect) {
            await this.hashConnect.openPairingModal();
        }
    }

    async disconnect() {
        if (this.hashConnect) {
            await this.hashConnect.disconnect();
            this.pairingData = null;
        }
    }

    isConnected() {
        return this.hashConnect?.connectedAccountIds && this.hashConnect.connectedAccountIds.length > 0;
    }

    getAccountId() {
        const accounts = this.hashConnect?.connectedAccountIds;
        return accounts && accounts.length > 0 ? accounts[0].toString() : null;
    }

    async getAccountBalance(): Promise<string> {
        if (!this.isConnected() || !this.hashConnect) {
            return "0";
        }

        const accountId = this.hashConnect.connectedAccountIds[0];

        // Fetch balance directly from Hedera Mirror Node (safest for balance without full Client setup)
        try {
            const response = await fetch(`https://testnet.mirrornode.hedera.com/api/v1/accounts/${accountId}`);
            const data = await response.json();
            const balTinybars = data.balance.balance; // in tinybars
            if (!balTinybars) return "0";
            return (balTinybars / 100000000).toFixed(2); // convert to HBAR
        } catch (e) {
            console.error("Error fetching balance:", e);
            return "0";
        }
    }

    async deployContract(bytecode: string): Promise<string> {
        if (!this.isConnected() || !this.hashConnect) {
            throw new Error("Wallet not connected");
        }

        const accountId = this.hashConnect.connectedAccountIds[0];
        const signer = this.hashConnect.getSigner(accountId) as any;

        try {
            console.log("Deploying contract...");
            const cleanBytecode = bytecode.startsWith('0x') ? bytecode.slice(2) : bytecode;

            // Step 1: Create File with Bytecode
            // Note: If bytecode is too large (approx > 6KB), we might need FileAppendTransaction.
            // For simple contracts, FileCreate is usually enough.
            console.log("Creating file...");

            // Remove .setKeys() as signer.getAccountKey() might not be implemented
            const fileCreateTx = new FileCreateTransaction()
                .setContents(cleanBytecode)
                .freezeWithSigner(signer);

            // Just execute directly (it handles signing)
            const fileCreateSubmit = await (await fileCreateTx).executeWithSigner(signer);
            const fileCreateReceipt = await fileCreateSubmit.getReceiptWithSigner(signer);
            const fileId = fileCreateReceipt.fileId;

            if (!fileId) throw new Error("Failed to create file");
            console.log("File created:", fileId.toString());

            // Step 2: Create Contract from File
            console.log("Creating contract...");
            const contractCreateTx = new ContractCreateTransaction()
                .setBytecodeFileId(fileId)
                .setGas(1000000) // 1,000,000 gas
                .freezeWithSigner(signer);

            // Just execute directly
            const contractCreateSubmit = await (await contractCreateTx).executeWithSigner(signer);
            const contractCreateReceipt = await contractCreateSubmit.getReceiptWithSigner(signer);
            const newContractId = contractCreateReceipt.contractId;

            if (!newContractId) {
                throw new Error("Failed to get contract ID");
            }

            console.log("Contract deployed:", newContractId.toString());
            return newContractId.toString();

        } catch (error) {
            console.error("Deployment failed:", error);
            throw error;
        }
    }
}

export const hederaService = new HederaService();
