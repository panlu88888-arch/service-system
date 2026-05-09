"use client"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ReactNode } from "react"

interface TruncatedCellProps {
  children: ReactNode
  value: string | null | undefined
  maxLength?: number
  className?: string
}

export function TruncatedCell({ children, value, maxLength = 20, className = "" }: TruncatedCellProps) {
  const displayValue = value || ""
  const isTruncated = displayValue.length > maxLength

  if (!isTruncated) {
    return <span className={className}>{children}</span>
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={`cursor-help ${className}`}>
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-md break-all">
        <p className="whitespace-pre-wrap">{displayValue}</p>
      </TooltipContent>
    </Tooltip>
  )
}
