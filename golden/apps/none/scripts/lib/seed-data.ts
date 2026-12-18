/**
 * The example content of the catalogue. Replace it with your own; `pnpm
 * db:seed` writes whatever is here.
 */
export interface SeedEntry {
  readonly slug: string;
  readonly position: number;
  readonly text: Readonly<Record<"en" | "pt-PT", { readonly name: string; readonly summary: string }>>;
}

export const seedEntries: readonly SeedEntry[] = [
  {
    slug: "cork-oak",
    position: 1,
    text: {
      en: { name: "Cork oak", summary: "Its bark is harvested every nine years to make cork." },
      "pt-PT": { name: "Sobreiro", summary: "A casca é retirada de nove em nove anos para fazer cortiça." },
    },
  },
  {
    slug: "olive-tree",
    position: 2,
    text: {
      en: { name: "Olive tree", summary: "Grown for olives and olive oil. Some trees are centuries old." },
      "pt-PT": { name: "Oliveira", summary: "Cultivada pela azeitona e pelo azeite. Algumas árvores têm séculos." },
    },
  },
  {
    slug: "stone-pine",
    position: 3,
    text: {
      en: { name: "Stone pine", summary: "An umbrella-shaped pine that gives pine nuts." },
      "pt-PT": { name: "Pinheiro-manso", summary: "Um pinheiro em forma de guarda-chuva que dá pinhões." },
    },
  },
  {
    slug: "sweet-chestnut",
    position: 4,
    text: {
      en: { name: "Sweet chestnut", summary: "Common in the north. Its chestnuts are roasted in autumn." },
      "pt-PT": { name: "Castanheiro", summary: "Comum no norte. As castanhas assam-se no outono." },
    },
  },
  {
    slug: "strawberry-tree",
    position: 5,
    text: {
      en: { name: "Strawberry tree", summary: "A small evergreen with red fruit that ripens in winter." },
      "pt-PT": { name: "Medronheiro", summary: "Uma pequena árvore de folha persistente, com frutos vermelhos que amadurecem no inverno." },
    },
  },
  {
    slug: "carob-tree",
    position: 6,
    text: {
      en: { name: "Carob tree", summary: "Typical of the Algarve. Its pods are ground into carob flour." },
      "pt-PT": { name: "Alfarrobeira", summary: "Típica do Algarve. As vagens são moídas para fazer farinha de alfarroba." },
    },
  },
];
