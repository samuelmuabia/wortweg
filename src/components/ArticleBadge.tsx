import type { Article, PartOfSpeech } from '../types/content';

interface ArticleBadgeProps {
  article: Article;
  partOfSpeech?: PartOfSpeech;
}

export function ArticleBadge({ article, partOfSpeech }: ArticleBadgeProps) {
  if (article === 'der') {
    return <span className="article-badge article-der">der</span>;
  }
  if (article === 'die') {
    return <span className="article-badge article-die">die</span>;
  }
  if (article === 'das') {
    return <span className="article-badge article-das">das</span>;
  }
  return (
    <span className="article-badge article-other">
      {partOfSpeech ?? 'wort'}
    </span>
  );
}
