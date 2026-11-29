import { PLANE_OUTLINE, PLANE_OUTLINE_WIDTH, PLANE_PATHS } from "./ship-art";

export default function PaperPlaneSvg() {
  return (
    <g strokeLinejoin="round" strokeWidth={PLANE_OUTLINE_WIDTH}>
      {PLANE_PATHS.map(({ d, fill }, index) => (
        <path key={d} d={d} fill={fill} stroke={index === 0 ? PLANE_OUTLINE : undefined} />
      ))}
    </g>
  );
}
