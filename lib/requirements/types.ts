export type Table = { headers: string[]; rows: string[][] };
export type Requirement = { id: string; title: string; sources: string[]; blocks: (string | Table)[] };
export type Section = { id: string; title: string; items: Requirement[] };
