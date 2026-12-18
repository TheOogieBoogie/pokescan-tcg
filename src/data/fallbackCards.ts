import type { CardPools, PokemonCard } from '../types/tcg';

function card(
  id: string,
  name: string,
  types: string[],
  rarity: string,
  rarityTier: PokemonCard['rarityTier'],
  setId: string,
  setName: string,
  number: string,
  hp: string,
  artist = 'Ken Sugimori',
  subtypes: string[] = ['Basic']
): PokemonCard {
  return {
    id,
    name,
    supertype: 'Pokémon',
    subtypes,
    hp,
    types,
    rarity,
    rarityTier,
    number,
    artist,
    set: {
      id: setId,
      name: setName,
      series: setId.startsWith('swsh') ? 'Sword & Shield' : 'Scarlet & Violet',
    },
    images: {
      small: `https://images.pokemontcg.io/${setId}/${number}.png`,
      large: `https://images.pokemontcg.io/${setId}/${number}_hires.png`,
    },
  };
}

export const FALLBACK_CARD_POOLS: CardPools = {
  updatedAt: 0,
  source: 'fallback',
  commonUncommon: [
    card('sv3pt5-1', 'Bulbasaur', ['Grass'], 'Common', 'common', 'sv3pt5', '151', '1', '70', 'Yuu Nishida'),
    card('sv3pt5-4', 'Charmander', ['Fire'], 'Common', 'common', 'sv3pt5', '151', '4', '70', 'GIDORA'),
    card('sv3pt5-7', 'Squirtle', ['Water'], 'Common', 'common', 'sv3pt5', '151', '7', '60', 'Mitsuhiro Arita'),
    card('sv3pt5-25', 'Pikachu', ['Lightning'], 'Common', 'common', 'sv3pt5', '151', '25', '60', 'Hiroyuki Yamamoto'),
    card('sv3pt5-39', 'Jigglypuff', ['Psychic'], 'Common', 'common', 'sv3pt5', '151', '39', '70', 'sowsow'),
    card('sv3pt5-133', 'Eevee', ['Colorless'], 'Common', 'common', 'sv3pt5', '151', '133', '70', 'Saya Tsuruta'),
    card('sv1-12', 'Sprigatito', ['Grass'], 'Common', 'common', 'sv1', 'Scarlet & Violet', '12', '60', 'Kouki Saitou'),
    card('sv1-36', 'Fuecoco', ['Fire'], 'Common', 'common', 'sv1', 'Scarlet & Violet', '36', '90', 'Akira Komayama'),
    card('sv1-52', 'Quaxly', ['Water'], 'Common', 'common', 'sv1', 'Scarlet & Violet', '52', '70', 'Mizue'),
    card('sv1-74', 'Pawmi', ['Lightning'], 'Common', 'common', 'sv1', 'Scarlet & Violet', '74', '60', 'Kanako Eo'),
    card('sv2-58', 'Marill', ['Psychic'], 'Common', 'common', 'sv2', 'Paldea Evolved', '58', '70', 'Narumi Sato'),
    card('sv3-26', 'Charmander', ['Fire'], 'Common', 'common', 'sv3', 'Obsidian Flames', '26', '60', 'Teeziro'),
    card('sv3pt5-2', 'Ivysaur', ['Grass'], 'Uncommon', 'uncommon', 'sv3pt5', '151', '2', '100', 'Yuu Nishida', ['Stage 1']),
    card('sv3pt5-5', 'Charmeleon', ['Fire'], 'Uncommon', 'uncommon', 'sv3pt5', '151', '5', '90', 'GIDORA', ['Stage 1']),
    card('sv3pt5-8', 'Wartortle', ['Water'], 'Uncommon', 'uncommon', 'sv3pt5', '151', '8', '100', 'Mitsuhiro Arita', ['Stage 1']),
    card('sv1-113', 'Riolu', ['Fighting'], 'Uncommon', 'uncommon', 'sv1', 'Scarlet & Violet', '113', '70', 'sui'),
  ],
  uncommonRare: [
    card('sv3pt5-26', 'Raichu', ['Lightning'], 'Rare', 'rare', 'sv3pt5', '151', '26', '140', 'DOM', ['Stage 1']),
    card('sv3pt5-94', 'Gengar', ['Psychic'], 'Rare', 'rare', 'sv3pt5', '151', '94', '130', 'Tomokazu Komiya', ['Stage 2']),
    card('sv3pt5-130', 'Gyarados', ['Water'], 'Rare', 'rare', 'sv3pt5', '151', '130', '180', 'hncl', ['Stage 1']),
    card('sv3pt5-143', 'Snorlax', ['Colorless'], 'Rare', 'rare', 'sv3pt5', '151', '143', '150', 'GOSSAN'),
    card('sv3pt5-149', 'Dragonite', ['Dragon'], 'Rare', 'rare', 'sv3pt5', '151', '149', '180', 'Sanosuke Sakuma', ['Stage 2']),
    card('sv1-114', 'Lucario', ['Fighting'], 'Rare', 'rare', 'sv1', 'Scarlet & Violet', '114', '130', 'Anesaki Dynamic', ['Stage 1']),
  ],
  rareHolo: [
    card('sv3pt5-134', 'Vaporeon', ['Water'], 'Rare Holo', 'rare_holo', 'sv3pt5', '151', '134', '130', 'Ryota Murayama', ['Stage 1']),
    card('sv3pt5-135', 'Jolteon', ['Lightning'], 'Rare Holo', 'rare_holo', 'sv3pt5', '151', '135', '110', 'Ryota Murayama', ['Stage 1']),
    card('sv3pt5-136', 'Flareon', ['Fire'], 'Rare Holo', 'rare_holo', 'sv3pt5', '151', '136', '130', 'Ryota Murayama', ['Stage 1']),
    card('sv3pt5-150', 'Mewtwo', ['Psychic'], 'Rare Holo', 'rare_holo', 'sv3pt5', '151', '150', '130', 'Bun Toujo'),
    card('sv2-127', 'Tyranitar', ['Darkness'], 'Rare Holo', 'rare_holo', 'sv2', 'Paldea Evolved', '127', '180', 'NC Empire', ['Stage 2']),
    card('sv1-139', 'Kingambit', ['Metal'], 'Rare Holo', 'rare_holo', 'sv1', 'Scarlet & Violet', '139', '170', 'Anesaki Dynamic', ['Stage 2']),
  ],
  doubleRareEx: [
    card('sv3pt5-3', 'Venusaur ex', ['Grass'], 'Double Rare', 'double_rare', 'sv3pt5', '151', '3', '340', '5ban Graphics', ['Stage 2', 'ex']),
    card('sv3pt5-6', 'Charizard ex', ['Fire'], 'Double Rare', 'double_rare', 'sv3pt5', '151', '6', '330', '5ban Graphics', ['Stage 2', 'ex']),
    card('sv3pt5-9', 'Blastoise ex', ['Water'], 'Double Rare', 'double_rare', 'sv3pt5', '151', '9', '330', '5ban Graphics', ['Stage 2', 'ex']),
    card('sv3pt5-151', 'Mew ex', ['Psychic'], 'Double Rare', 'double_rare', 'sv3pt5', '151', '151', '180', '5ban Graphics', ['Basic', 'ex']),
    card('sv1-81', 'Miraidon ex', ['Lightning'], 'Double Rare', 'double_rare', 'sv1', 'Scarlet & Violet', '81', '220', '5ban Graphics', ['Basic', 'ex']),
    card('sv1-125', 'Koraidon ex', ['Fighting'], 'Double Rare', 'double_rare', 'sv1', 'Scarlet & Violet', '125', '230', '5ban Graphics', ['Basic', 'ex']),
  ],
  illustrationUltra: [
    card('sv3pt5-166', 'Bulbasaur', ['Grass'], 'Illustration Rare', 'ultra_rare', 'sv3pt5', '151', '166', '70', 'Yoriyuki Ikegami'),
    card('sv3pt5-168', 'Charmander', ['Fire'], 'Illustration Rare', 'ultra_rare', 'sv3pt5', '151', '168', '70', 'Miki Kudo'),
    card('sv3pt5-170', 'Squirtle', ['Water'], 'Illustration Rare', 'ultra_rare', 'sv3pt5', '151', '170', '60', 'Mitsuhiro Arita'),
    card('sv3pt5-173', 'Pikachu', ['Lightning'], 'Illustration Rare', 'ultra_rare', 'sv3pt5', '151', '173', '60', 'Hiroyuki Yamamoto'),
    card('sv3pt5-183', 'Charizard ex', ['Fire'], 'Ultra Rare', 'ultra_rare', 'sv3pt5', '151', '183', '330', '5ban Graphics', ['Stage 2', 'ex']),
    card('sv3pt5-193', 'Mew ex', ['Psychic'], 'Ultra Rare', 'ultra_rare', 'sv3pt5', '151', '193', '180', '5ban Graphics', ['Basic', 'ex']),
  ],
  hyperSecret: [
    card('sv3pt5-199', 'Charizard ex', ['Fire'], 'Special Illustration Rare', 'secret_rare', 'sv3pt5', '151', '199', '330', 'miki kudo', ['Stage 2', 'ex']),
    card('sv3pt5-200', 'Blastoise ex', ['Water'], 'Special Illustration Rare', 'secret_rare', 'sv3pt5', '151', '200', '330', 'Mitsuhiro Arita', ['Stage 2', 'ex']),
    card('sv3pt5-205', 'Mew ex', ['Psychic'], 'Hyper Rare', 'secret_rare', 'sv3pt5', '151', '205', '180', '5ban Graphics', ['Basic', 'ex']),
    card('sv3-228', 'Charizard ex', ['Darkness'], 'Hyper Rare', 'secret_rare', 'sv3', 'Obsidian Flames', '228', '330', '5ban Graphics', ['Stage 2', 'ex']),
    card('sv1-253', 'Miraidon ex', ['Lightning'], 'Hyper Rare', 'secret_rare', 'sv1', 'Scarlet & Violet', '253', '220', '5ban Graphics', ['Basic', 'ex']),
  ],
};
