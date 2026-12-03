export interface TableCard {
  x: number;
  y: number;
  width: number;
  height: number;
}
export function sotaTable(
  width: number,
  height: number,
): { center: TableCard; player: TableCard; rival: TableCard } {
  if (height > width * 1.1) {
    const centerHeight = Math.min(height * 0.49, width * 0.85),
      handHeight = Math.min(height * 0.28, width * 0.46);
    return {
      center: {
        x: width * 0.5,
        y: height * 0.3,
        width: (centerHeight * 2) / 3,
        height: centerHeight,
      },
      player: {
        x: width * 0.22,
        y: height * 0.79,
        width: (handHeight * 2) / 3,
        height: handHeight,
      },
      rival: {
        x: width * 0.78,
        y: height * 0.79,
        width: (handHeight * 2) / 3,
        height: handHeight,
      },
    };
  }
  const centerHeight = Math.min(height * 0.76, width * 0.4, 560),
    handHeight = centerHeight * 0.9;
  return {
    center: {
      x: width * 0.5,
      y: height * 0.49,
      width: (centerHeight * 2) / 3,
      height: centerHeight,
    },
    player: {
      x: width * 0.16,
      y: height * 0.49,
      width: (handHeight * 2) / 3,
      height: handHeight,
    },
    rival: {
      x: width * 0.84,
      y: height * 0.49,
      width: (handHeight * 2) / 3,
      height: handHeight,
    },
  };
}
export function containsCard(card: TableCard, x: number, y: number): boolean {
  return (
    Math.abs(x - card.x) <= card.width / 2 + 6 &&
    Math.abs(y - card.y) <= card.height / 2 + 6
  );
}
