import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// تاريخ الانتهاء نفسه محسوب ضمن المدة، والمقارنة بتوقيت غزة مش السيرفر
export function hasDeadlinePassed(endDate: string) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Gaza" })
  return endDate < today
}
