"use client";
import { Fragment, useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";

/** Las palabras entran una a una con rebote y saltan al pasar el cursor. */
export function AnimatedText({ text }: { text: string }) {
  return (
    <MotionConfig reducedMotion="user">
      {text.split(" ").map((word, i) => (
        <Fragment key={i}>
          <motion.span
            className="text-gradient inline-block pb-[0.1em]"
            initial={{ opacity: 0, y: 28, rotate: 6 }}
            animate={{ opacity: 1, y: 0, rotate: 0, transition: { type: "spring", delay: i * 0.08, stiffness: 220, damping: 15 } }}
            whileHover={{ y: -6, scale: 1.08, transition: { type: "spring", stiffness: 400, damping: 10 } }}
          >
            {word}
          </motion.span>{" "}
        </Fragment>
      ))}
    </MotionConfig>
  );
}

export function RotatingWord({ words }: { words: string[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((n) => (n + 1) % words.length), 2200);
    return () => clearInterval(timer);
  }, [words.length]);
  return (
    <MotionConfig reducedMotion="user">
      <span className="inline-block overflow-hidden align-bottom">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={words[index]} className="text-gradient inline-block pb-[0.1em] font-bold"
            initial={{ y: "100%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-100%", opacity: 0 }}>
            {words[index]}
          </motion.span>
        </AnimatePresence>
      </span>
    </MotionConfig>
  );
}
