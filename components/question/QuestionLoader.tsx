"use client"

import Image from "next/image"
import { motion } from "framer-motion"

import type { LoaderAsset } from "@/lib/loader-assets"

type Props = {
  loader: LoaderAsset
  questionId: number
  onComplete: (questionId: number) => void
}

export function QuestionLoader({ loader, questionId, onComplete }: Props) {
  return (
    <div
      className="question-loader-backdrop fixed inset-0 z-50 grid place-items-center overflow-hidden p-6"
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">Preparing the next question</span>
      <motion.div
        key={questionId}
        initial={{
          x: "-62vw",
          y: "-120vh",
          rotate: -18,
          scale: 0.82,
          opacity: 0,
        }}
        animate={{
          x: ["-62vw", "-7vw", "3vw", "0vw", "0vw", "52vw"],
          y: ["-120vh", "8vh", "-5vh", "0vh", "0vh", "118vh"],
          rotate: [-18, 7, -4, 1, 1, 15],
          scale: [0.82, 1.07, 0.96, 1, 1, 0.9],
          opacity: [0, 1, 1, 1, 1, 0],
        }}
        transition={{
          duration: 3.6,
          times: [0, 0.24, 0.34, 0.44, 0.72, 1],
          ease: ["easeOut", "easeInOut", "easeOut", "easeInOut", "easeIn"],
        }}
        onAnimationComplete={() => onComplete(questionId)}
        className="marble sketch sketch-strong relative h-[min(58svh,32rem)] w-[min(82vw,42rem)] overflow-hidden rounded-3xl border-0 shadow-[0_32px_90px_rgba(0,0,0,0.45)]"
      >
        <Image
          src={loader.src}
          alt=""
          fill
          priority
          unoptimized
          sizes="(max-width: 768px) 82vw, 672px"
          className="object-contain p-3"
        />
      </motion.div>
    </div>
  )
}
