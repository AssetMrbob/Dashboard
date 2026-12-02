/** Preset animasi bersama. Masuk grafik 600–1000 ms, interaksi kecil 150–200 ms. */
export const EASE = [0.2, 0.8, 0.2, 1] as const;
export const DUR = { entrance: 0.8, chart: 900, micro: 0.18, modal: 0.2 } as const;

export const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };

export const liftHover = { y: -2, transition: { duration: DUR.micro } };
