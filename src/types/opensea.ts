export interface OpenSeaNftModel {
    name: string;
    description: string;
    imageUrl: string;
    collectionName: string;
    permalink: string;
}

export interface OpenSeaFetchResult {
    nfts: OpenSeaNftModel[];
    nextCursor?: string;
}

export interface TopCollectionModel {
    name: string;
    slug: string;
    image: string;
    contract: string;
    floorPrice?: number;
    totalVolume?: number;
}

export interface CollectionDetailModel {
    name: string;
    slug: string;
    image: string;
    banner: string;
    description: string;
    contract: string;
    owner: string;
    totalSupply: number;
    createdDate: string;
    category: string;
    floorPrice?: number;
    totalVolume?: number;
    owners?: number;
}
export const TOP_COLLECTIONS = [
    {
        name: 'Bored Ape',
        slug: 'boredapeyachtclub',
        contract: '0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D',
        image: 'https://cloudflare-ipfs.com/ipfs/QmRRPWG96cmgTn2qSzjwr2qvfNEuhunv6FNeMFGa9bx6mQ',
    },
    {
        name: 'CryptoPunks',
        slug: 'cryptopunks',
        contract: '0xb47e3cd837dDF8e4c57F05d70Ab865de6e193BBB',
        image: 'https://www.larvalabs.com/public/images/cryptopunks/punk8348.png',
    },
    {
        name: 'Azuki',
        slug: 'azuki',
        contract: '0xED5AF388653567Af2F388E6224dC7C4b3241C544',
        image: 'https://cloudflare-ipfs.com/ipfs/QmYDvPAXtiJg7s8JdRBSLWdgSphQdac8j1YuQNNxcGE1hg/0.png',
    },
    {
        name: 'Mutant Ape',
        slug: 'mutant-ape-yacht-club',
        contract: '0x60E4d786628Fea6478F785A6d7e704777c86a7c6',
        image: 'https://cloudflare-ipfs.com/ipfs/QmWJW8yXhsVGfvvGLqhLuAqmPfhDxvyJkJUvkPNvUYPpHp',
    },
    {
        name: 'Doodles',
        slug: 'doodles-official',
        contract: '0x8a90CAb2b38dba80c64b7734e58Ee1dB38B8992e',
        image: 'https://cloudflare-ipfs.com/ipfs/QmPMc4tcBsMqLRuCQtPmPe84bpSjrC3Ky7t3JWuHXYB4aS/1.png',
    },
    {
        name: 'Clone X',
        slug: 'clonex',
        contract: '0x49cF6f5d44E70224e2E23fDcdd2C053F30aDA28B',
        image: 'https://cloudflare-ipfs.com/ipfs/QmXkxpwAHCtDXbbZHUwqtFucG1RMS6T87vi1CdvadfL7qA/1.png',
    },
    {
        name: 'Meebits',
        slug: 'meebits',
        contract: '0x7Bd29408f11D2bFC23c34f18275bBf23bB716Bc7',
        image: 'https://cloudflare-ipfs.com/ipfs/QmWXJXRdExse2YHRY21Wvh4pjRxNRQcWVhcKw4DLVnqGqs/10000.png',
    },
    {
        name: 'Pudgy Penguins',
        slug: 'pudgypenguins',
        contract: '0xBd3531da5CF5857e7CfAA92426877b022e612cf8',
        image: 'https://cloudflare-ipfs.com/ipfs/QmNf1UsmdGaMbpatQ6toXSkzDpizaGmC9zfunCyoz1enD5/penguin/1.png',
    },
];
