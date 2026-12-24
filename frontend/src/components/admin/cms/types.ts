export interface Entry {
  id: string;
  entry_type: "experience" | "education" | "skill" | "achievement";
  title: string;
  subtitle: string;
  description: string;
  text_direction?: "ltr" | "rtl";
  sort_order: number;
  has_image?: boolean;
  image_caption?: string;
}

export interface MediaItem {
  id: string;
  service_id: string;
  media_type: "image" | "video";
  caption: string;
  sort_order: number;
}

export interface AdminProject {
  id: string;
  slug: string;
  name: string;
  description: string;
  content_markdown: string;
  content_source: string;
  github_synced_at?: string;
  show_in_portfolio: boolean;
  tech_stack: string[];
  github_url: string;
  live_url: string;
  live_url_label: string;
  allow_access_request: boolean;
  access_request_label: string;
  is_featured: boolean;
  text_direction?: "ltr" | "rtl";
  media: MediaItem[];
}

export interface GarageMediaItem {
  id: string;
  post_id: string;
  media_type: "image" | "video" | "file";
  caption: string;
  filename?: string;
}

export interface AdminGaragePost {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content_markdown: string;
  language: "en" | "fa";
  tags: string[];
  github_url: string;
  live_url: string;
  has_cover: boolean;
  is_published: boolean;
  is_pinned: boolean;
  view_count: number;
  media: GarageMediaItem[];
}
