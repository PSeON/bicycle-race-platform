type PageDescriptionProps = { readonly children: string };

/** The summary that search engines may show below the title. React moves it to the head. */
export function PageDescription({ children }: PageDescriptionProps) {
  return <meta name="description" content={children} />;
}
