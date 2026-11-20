"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { ProveedorConsejos } from "@/components/ui/controles";
import { ProveedorConsola } from "@/datos/consola";

export function Marco({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ProveedorConsejos>
        <ProveedorConsola>
          {children}
        </ProveedorConsola>
      </ProveedorConsejos>
    </MotionConfig>
  );
}
