/** Part of the day for the greeting: before 11h morning, before 13h noon, before 18h afternoon, else evening. */
export const greetingPart = (hour: number): string =>
  hour < 11 ? "buổi sáng" : hour < 13 ? "buổi trưa" : hour < 18 ? "buổi chiều" : "buổi tối";
