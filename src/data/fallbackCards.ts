import type { CardPools, PokemonCard } from '../types/tcg';

function tcgdexCard(
  setId: string,
  localId: string,
  name: string,
  types: string[],
  rarity: string,
  rarityTier: PokemonCard['rarityTier'],
  setName: string,
  hp: string,
  artist = 'Ken Sugimori',
  subtypes: string[] = ['Basic']
): PokemonCard {
  const series = setId.startsWith('swsh') ? 'swsh' : 'sv';
  const baseImg = `https://assets.tcgdex.net/en/${series}/${setId}/${localId}`;
  return {
    id: `${setId}-${localId}`,
    name,
    supertype: 'Pokémon',
    subtypes,
    hp,
    types,
    rarity,
    rarityTier,
    number: localId,
    artist,
    set: {
      id: setId,
      name: setName,
      series: series === 'swsh' ? 'Sword & Shield' : 'Scarlet & Violet',
    },
    images: {
      small: `${baseImg}/low.webp`,
      large: `${baseImg}/high.webp`,
    },
  };
}

export const FALLBACK_CARD_POOLS: CardPools = {
  updatedAt: 0,
  source: 'fallback',
  commonUncommon: [
    tcgdexCard('sv03.5', '001', 'Bulbasaur', ['Grass'], 'Common', 'common', '151', '70', 'Yuu Nishida'),
    tcgdexCard('sv03.5', '004', 'Charmander', ['Fire'], 'Common', 'common', '151', '70', 'GIDORA'),
    tcgdexCard('sv03.5', '007', 'Squirtle', ['Water'], 'Common', 'common', '151', '60', 'Mitsuhiro Arita'),
    tcgdexCard('sv03.5', '025', 'Pikachu', ['Lightning'], 'Common', 'common', '151', '60', 'Hiroyuki Yamamoto'),
    tcgdexCard('sv03.5', '039', 'Jigglypuff', ['Psychic'], 'Common', 'common', '151', '70', 'sowsow'),
    tcgdexCard('sv03.5', '133', 'Eevee', ['Colorless'], 'Common', 'common', '151', '70', 'Saya Tsuruta'),
    tcgdexCard('sv01', '012', 'Sprigatito', ['Grass'], 'Common', 'common', 'Scarlet & Violet', '60', 'Kouki Saitou'),
    tcgdexCard('sv01', '036', 'Fuecoco', ['Fire'], 'Common', 'common', 'Scarlet & Violet', '90', 'Akira Komayama'),
    tcgdexCard('sv01', '052', 'Quaxly', ['Water'], 'Common', 'common', 'Scarlet & Violet', '70', 'Mizue'),
    tcgdexCard('sv01', '074', 'Pawmi', ['Lightning'], 'Common', 'common', 'Scarlet & Violet', '60', 'Kanako Eo'),
    tcgdexCard('sv02', '058', 'Marill', ['Psychic'], 'Common', 'common', 'Paldea Evolved', '70', 'Narumi Sato'),
    tcgdexCard('sv03', '026', 'Charmander', ['Fire'], 'Common', 'common', 'Obsidian Flames', '60', 'Teeziro'),
    tcgdexCard('sv03.5', '002', 'Ivysaur', ['Grass'], 'Uncommon', 'uncommon', '151', '100', 'Yuu Nishida', ['Stage 1']),
    tcgdexCard('sv03.5', '005', 'Charmeleon', ['Fire'], 'Uncommon', 'uncommon', '151', '90', 'GIDORA', ['Stage 1']),
    tcgdexCard('sv03.5', '008', 'Wartortle', ['Water'], 'Uncommon', 'uncommon', '151', '100', 'Mitsuhiro Arita', ['Stage 1']),
    tcgdexCard('sv01', '113', 'Riolu', ['Fighting'], 'Uncommon', 'uncommon', 'Scarlet & Violet', '70', 'sui'),
  ],
  uncommonRare: [
    tcgdexCard('sv03.5', '026', 'Raichu', ['Lightning'], 'Rare', 'rare', '151', '140', 'DOM', ['Stage 1']),
    tcgdexCard('sv03.5', '094', 'Gengar', ['Psychic'], 'Rare', 'rare', '151', '130', 'Tomokazu Komiya', ['Stage 2']),
    tcgdexCard('sv03.5', '130', 'Gyarados', ['Water'], 'Rare', 'rare', '151', '180', 'hncl', ['Stage 1']),
    tcgdexCard('sv03.5', '143', 'Snorlax', ['Colorless'], 'Rare', 'rare', '151', '150', 'GOSSAN'),
    tcgdexCard('sv03.5', '149', 'Dragonite', ['Dragon'], 'Rare', 'rare', '151', '180', 'Sanosuke Sakuma', ['Stage 2']),
    tcgdexCard('sv01', '114', 'Lucario', ['Fighting'], 'Rare', 'rare', 'Scarlet & Violet', '130', 'Anesaki Dynamic', ['Stage 1']),
  ],
  rareHolo: [
    tcgdexCard('sv03.5', '134', 'Vaporeon', ['Water'], 'Holo Rare', 'rare_holo', '151', '130', 'Ryota Murayama', ['Stage 1']),
    tcgdexCard('sv03.5', '135', 'Jolteon', ['Lightning'], 'Holo Rare', 'rare_holo', '151', '110', 'Ryota Murayama', ['Stage 1']),
    tcgdexCard('sv03.5', '136', 'Flareon', ['Fire'], 'Holo Rare', 'rare_holo', '151', '130', 'Ryota Murayama', ['Stage 1']),
    tcgdexCard('sv03.5', '150', 'Mewtwo', ['Psychic'], 'Holo Rare', 'rare_holo', '151', '130', 'Bun Toujo'),
    tcgdexCard('sv02', '127', 'Tyranitar', ['Darkness'], 'Holo Rare', 'rare_holo', 'Paldea Evolved', '180', 'NC Empire', ['Stage 2']),
    tcgdexCard('sv01', '139', 'Kingambit', ['Metal'], 'Holo Rare', 'rare_holo', 'Scarlet & Violet', '170', 'Anesaki Dynamic', ['Stage 2']),
  ],
  doubleRareEx: [
    tcgdexCard('sv03.5', '003', 'Venusaur ex', ['Grass'], 'Double rare', 'double_rare', '151', '340', '5ban Graphics', ['Stage 2', 'ex']),
    tcgdexCard('sv03.5', '006', 'Charizard ex', ['Fire'], 'Double rare', 'double_rare', '151', '330', '5ban Graphics', ['Stage 2', 'ex']),
    tcgdexCard('sv03.5', '009', 'Blastoise ex', ['Water'], 'Double rare', 'double_rare', '151', '330', '5ban Graphics', ['Stage 2', 'ex']),
    tcgdexCard('sv03.5', '151', 'Mew ex', ['Psychic'], 'Double rare', 'double_rare', '151', '180', '5ban Graphics', ['Basic', 'ex']),
    tcgdexCard('sv01', '081', 'Miraidon ex', ['Lightning'], 'Double rare', 'double_rare', 'Scarlet & Violet', '220', '5ban Graphics', ['Basic', 'ex']),
    tcgdexCard('sv01', '125', 'Koraidon ex', ['Fighting'], 'Double rare', 'double_rare', 'Scarlet & Violet', '230', '5ban Graphics', ['Basic', 'ex']),
  ],
  illustrationUltra: [
    tcgdexCard('sv03.5', '166', 'Bulbasaur', ['Grass'], 'Illustration rare', 'ultra_rare', '151', '70', 'Yoriyuki Ikegami'),
    tcgdexCard('sv03.5', '168', 'Charmander', ['Fire'], 'Illustration rare', 'ultra_rare', '151', '70', 'miki kudo'),
    tcgdexCard('sv03.5', '170', 'Squirtle', ['Water'], 'Illustration rare', 'ultra_rare', '151', '60', 'Mitsuhiro Arita'),
    tcgdexCard('sv03.5', '173', 'Pikachu', ['Lightning'], 'Illustration rare', 'ultra_rare', '151', '60', 'Hiroyuki Yamamoto'),
    tcgdexCard('sv03.5', '183', 'Charizard ex', ['Fire'], 'Ultra Rare', 'ultra_rare', '151', '330', '5ban Graphics', ['Stage 2', 'ex']),
    tcgdexCard('sv03.5', '193', 'Mew ex', ['Psychic'], 'Ultra Rare', 'ultra_rare', '151', '180', '5ban Graphics', ['Basic', 'ex']),
  ],
  hyperSecret: [
    tcgdexCard('sv03.5', '199', 'Charizard ex', ['Fire'], 'Special illustration rare', 'secret_rare', '151', '330', 'miki kudo', ['Stage 2', 'ex']),
    tcgdexCard('sv03.5', '200', 'Blastoise ex', ['Water'], 'Special illustration rare', 'secret_rare', '151', '330', 'Mitsuhiro Arita', ['Stage 2', 'ex']),
    tcgdexCard('sv03.5', '205', 'Mew ex', ['Psychic'], 'Hyper rare', 'secret_rare', '151', '180', '5ban Graphics', ['Basic', 'ex']),
    tcgdexCard('sv03', '228', 'Charizard ex', ['Darkness'], 'Hyper rare', 'secret_rare', 'Obsidian Flames', '330', '5ban Graphics', ['Stage 2', 'ex']),
    tcgdexCard('sv01', '253', 'Miraidon ex', ['Lightning'], 'Hyper rare', 'secret_rare', 'Scarlet & Violet', '220', '5ban Graphics', ['Basic', 'ex']),
  ],
};
