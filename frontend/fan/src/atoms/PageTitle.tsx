type PageTitleProps = { readonly children: string };

/** The title in the browser tab. React moves it to the head of the page. */
export function PageTitle({ children }: PageTitleProps) {
  return <title>{`${children} – Bicycle Race Platform`}</title>;
}
