export interface WorkspaceSelectionDimensions {
  width: number;
  height: number;
  depth: number;
}

function formatAxisDimension(value: number): string {
  if (!Number.isFinite(value)) return "—";

  const rounded = Math.round(value * 10) / 10;
  if (Object.is(rounded, -0)) return "0";
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** Formats the currently selected furniture/part dimensions in millimetres. */
export function formatWorkspaceSelectionDimensions(
  dimensions: WorkspaceSelectionDimensions,
): string {
  return formatAxisDimension(dimensions.width) + " × " +
    formatAxisDimension(dimensions.height) + " × " +
    formatAxisDimension(dimensions.depth) + " mm";
}
