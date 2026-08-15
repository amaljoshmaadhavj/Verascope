"use client";

import React from "react";
import { QRCodeSVG } from "qrcode.react";

interface QRCodeProps {
  value: string;
  size?: number;
  className?: string;
}

export function QRCode({ value, size = 200, className = "" }: QRCodeProps) {
  return (
    <div className={`p-4 bg-white border-2 border-accent rounded-xl inline-block ${className}`}>
      <QRCodeSVG value={value} size={size} />
    </div>
  );
}
