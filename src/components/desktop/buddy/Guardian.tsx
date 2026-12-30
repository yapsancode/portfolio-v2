import { useState } from "react";
import { statueKnocks } from "./knocks";
import styles from "./Guardian.module.css";

/** The big statue, Buddy's father. Buddy doesn't like it when somebody knocks. */
export default function Guardian({ onDisturb }: { onDisturb: () => void }) {
  const [knock] = useState(statueKnocks);
  return (
    <button
      type="button"
      lang="ms"
      aria-label="Ketuk patung tiga kali"
      className={styles.stone}
      onClick={() => { if (knock(performance.now())) onDisturb(); }}
    />
  );
}
