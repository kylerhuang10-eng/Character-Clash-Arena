export type Universe = 'Marvel' | 'DC' | 'Star Wars' | 'Anime' | 'Custom' | 'Default';

export interface Character {
  id: string;
  name: string;
  universe: Universe;
}

export type GameMode = 'MENU' | 'FIVE_V_FIVE' | 'BLIND_RANK' | 'KING_OF_THE_HILL' | 'CHARACTER_BUILDER' | 'FUSION_ATTACKER';

export interface BattleMatchup {
  charA: Character;
  charB: Character;
  winnerName: string;
  reason: string;
}

export const ATTRIBUTES = [
    "Strength", "Speed", "Agility", "Durability", 
    "Abilities", "Combat Skills", "Intelligence (IQ)", 
    "Battle IQ", "Technology/Items"
] as const;

export type Attribute = typeof ATTRIBUTES[number];

export type CustomCharacter = {
    [key in Attribute]: string;
};