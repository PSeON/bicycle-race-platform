import "./Notice.scss";
import type { ReactNode } from "react";
import { classNames } from "~shared/classNames";

type NoticeProps = {
  readonly title: string;
  readonly children?: ReactNode;
  readonly isError?: boolean;
};

/** Explains why something is missing or went wrong, and what to do next. */
export function Notice({ title, children, isError = false }: NoticeProps) {
  return (
    <div className={classNames("Notice", isError && "m-error")}>
      <p className="Notice-title">{title}</p>
      {children}
    </div>
  );
}
