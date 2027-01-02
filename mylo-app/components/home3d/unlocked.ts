/* Skins open with your level, the same rule the Customise screen uses. What you are wearing always shows. */
export const levelSkins = <S extends { id: string; level: number }>(all: S[], level: number, every: boolean, on: string | null) => all.filter(s => every || s.level <= level || s.id === on);
