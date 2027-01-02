import {
  CircleCheck,
  CircleDashed,
  CircleMinus,
  CircleQuestionMark,
  CircleX,
  Clock,
  TriangleAlert,
} from "lucide-react";

const states = {
  apply: { word: "Apply", Icon: CircleCheck, color: "text-apply" },
  consider: { word: "Consider", Icon: CircleQuestionMark, color: "text-consider" },
  skip: { word: "Skip", Icon: CircleMinus, color: "text-skip" },
  queued: { word: "Queued", Icon: Clock, color: "text-skip" },
  analyzing: { word: "Analyzing", Icon: CircleDashed, color: "text-ink" },
  running: { word: "Running", Icon: CircleDashed, color: "text-ink" },
  stalled: { word: "Stalled", Icon: TriangleAlert, color: "text-consider" },
  completed: { word: "Completed", Icon: CircleCheck, color: "text-apply" },
  connected: { word: "Connected", Icon: CircleCheck, color: "text-apply" },
  failed: { word: "Failed", Icon: CircleX, color: "text-fail" },
};

export const stateWord = (state: keyof typeof states) => states[state].word;

/** Names a state with an icon, a word and a color. */
export function Badge({ state }: { state: keyof typeof states }) {
  const { word, Icon, color } = states[state];
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${color}`}>
      <Icon size={16} strokeWidth={1.6} />
      {word}
    </span>
  );
}
