// One sentence for a stored face comparison. The template itself never reaches
// the browser, so the distance is all there is to show.
export const describeFaceMatch = (faceMatch) => {
  if (!faceMatch || typeof faceMatch.matched !== "boolean") return null;

  const verdict = faceMatch.matched ? "matched" : "not matched";
  if (!Number.isFinite(faceMatch.distance)) return verdict;

  return `${verdict} (distance ${faceMatch.distance.toFixed(2)})`;
};
