import { ago } from "../lib/format";
import { useNews } from "../lib/queries";

/** World market headlines; shows nothing when news is off or unavailable. */
export default function News({ limit = 6 }) {
  const { data } = useNews();
  if (!data?.articles.length) return null;
  return (
    <section className="page mt-20" aria-labelledby="news">
      <h2 id="news" className="text-3xl">World market news</h2>
      <ul className="mt-6 grid gap-x-10 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
        {data.articles.slice(0, limit).map((article) => (
          <li key={article.id} className="border-t border-line pt-4">
            <a href={article.url} target="_blank" rel="noopener noreferrer" className="text-lg leading-snug font-semibold hover:underline">{article.headline}</a>
            <p className="mt-1 text-sm text-muted">{article.source}, {ago(article.publishedAt)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
