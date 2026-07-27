import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useGetEbook, useListEbookPages, useUploadEbookImage, getGetEbookQueryKey, type EbookPage } from "@workspace/api-client-react";
import { UserLayout } from "@/components/layout/user-layout";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { ImagePlus, Download, Pencil, Check, FileDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

/** Strip a redundant "Audit N: " / "Audit N — " prefix that is already stored in the title */
function cleanTitle(title: string, chapterNumber: number | string | null | undefined): string {
  if (!chapterNumber) return title;
  return title.replace(new RegExp(`^Audit\\s+${chapterNumber}\\s*[:\\u2014\\u2013\\-]+\\s*`, "i"), "").trim();
}

// Customizable Image Zone for admins to swap images inline
function CustomizableImage({ src, alt, className, section, isEditing, onUpload }: {
  src: string | null | undefined,
  alt: string,
  className?: string,
  section: "header" | "body" | "sidebar" | "footer",
  isEditing: boolean,
  onUpload: (section: "header" | "body" | "sidebar" | "footer", file: File) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onUpload(section, e.target.files[0]);
    }
  };

  if (!isEditing && !src) return null;

  return (
    <div className={`relative group overflow-hidden ${className}`}>
      {src ? (
        <img src={src} alt={alt} className="w-full h-full object-cover transition-opacity duration-300" />
      ) : (
        <div className="w-full h-full bg-muted/20 border-2 border-dashed border-border flex items-center justify-center">
          <span className="text-sm text-muted-foreground font-medium flex items-center gap-2">
            <ImagePlus className="w-4 h-4" />
            Upload {alt}
          </span>
        </div>
      )}
      {isEditing && (
        <>
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
            <Button
              variant="secondary"
              size="sm"
              className="shadow-xl shadow-black/20"
              onClick={() => fileInputRef.current?.click()}
            >
              Change {alt}
            </Button>
          </div>
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept="image/*"
            onChange={handleChange}
          />
        </>
      )}
    </div>
  );
}

// Renders a book page wrapper
function BookPage({ children, className = "", noPadding = false }: {
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}) {
  return (
    <div className={`book-page ${noPadding ? "book-page--cover" : ""} ${className}`}>
      {children}
    </div>
  );
}

export default function EbookReader() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const { data: ebook, isLoading: isLoadingEbook } = useGetEbook();
  const { data: pages, isLoading: isLoadingPages } = useListEbookPages();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const uploadImage = useUploadEbookImage();

  const [isEditingCustomImages, setIsEditingCustomImages] = useState(false);

  // Auto-inject CSS variables for custom colors
  useEffect(() => {
    if (ebook) {
      if (ebook.primaryColor) {
        document.documentElement.style.setProperty('--primary', hexToHsl(ebook.primaryColor));
      }
      if (ebook.accentColor) {
        document.documentElement.style.setProperty('--accent', hexToHsl(ebook.accentColor));
      }
    }
    return () => {
      document.documentElement.style.removeProperty('--primary');
      document.documentElement.style.removeProperty('--accent');
    };
  }, [ebook]);

  const handleImageUpload = (section: "header" | "body" | "sidebar" | "footer", file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      const base64Data = base64.split(",")[1];
      const loadingToast = toast({ title: "Uploading...", description: `Customizing ${section} image` });
      uploadImage.mutate({ section, data: { imageData: base64Data, mimeType: file.type } }, {
        onSuccess: () => {
          loadingToast.dismiss();
          toast({ title: "Custom image applied" });
          queryClient.invalidateQueries({ queryKey: getGetEbookQueryKey() });
        },
        onError: (err: Error) => {
          loadingToast.dismiss();
          toast({ variant: "destructive", title: "Upload failed", description: err.message });
        }
      });
    };
    reader.readAsDataURL(file);
  };

  const handleDownload = () => {
    toast({ title: "Opening print dialog…", description: 'Select "Save as PDF" and enable Background Graphics for best results.' });
    setTimeout(() => window.print(), 300);
  };

  if (isLoadingEbook || isLoadingPages) {
    return (
      <UserLayout>
        <div className="flex h-64 w-full items-center justify-center">
          <Spinner className="h-8 w-8 text-primary" />
        </div>
      </UserLayout>
    );
  }

  if (!ebook) {
    return <UserLayout><div className="p-8 text-center text-muted-foreground">Publication not available.</div></UserLayout>;
  }

  // Markdown renderer: bold, italic, headings, lists
  const renderContent = (content: string) => {
    return content.split('\n\n').map((paragraph, idx) => {
      if (paragraph.startsWith('### ')) {
        return <h4 key={idx} className="text-lg font-serif font-bold text-foreground mb-3 mt-6 tracking-tight">{paragraph.slice(4)}</h4>;
      }
      if (paragraph.startsWith('## ')) {
        return <h3 key={idx} className="text-xl font-serif font-bold text-foreground mb-4 mt-8 tracking-tight">{paragraph.slice(3)}</h3>;
      }
      if (paragraph.startsWith('# ')) {
        return <h2 key={idx} className="text-2xl font-serif font-bold text-foreground mb-5 mt-8 tracking-tight">{paragraph.slice(2)}</h2>;
      }

      let html = paragraph.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');

      if (paragraph.trim().startsWith('- ')) {
        const items = paragraph.trim().split('\n').filter(l => l.trim().startsWith('- ')).map(item => {
          const text = item.slice(2).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>');
          return `<li class="ml-4 mb-2">${text}</li>`;
        }).join('');
        return <ul key={idx} className="list-disc pl-4 mb-5 space-y-1" dangerouslySetInnerHTML={{ __html: items }} />;
      }

      if (/^\d+\./.test(paragraph.trim())) {
        const items = paragraph.trim().split('\n').map(item => {
          const text = item.replace(/^\d+\.\s*/, '').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>');
          return `<li class="ml-4 mb-2">${text}</li>`;
        }).join('');
        return <ol key={idx} className="list-decimal pl-4 mb-5 space-y-1" dangerouslySetInnerHTML={{ __html: items }} />;
      }

      return <p key={idx} className="mb-5 leading-[1.9] text-foreground/90 text-justify" dangerouslySetInnerHTML={{ __html: html }} />;
    });
  };

  // Count front-matter pages for page numbering offset
  // front cover, title, [about], toc, [body image] = variable offset
  const hasFrontCover = !!ebook.frontCoverUrl;
  const hasAbout = !!(ebook.sidebarContent || ebook.sidebarImageUrl);
  const hasBodyImage = !!ebook.bodyImageUrl;
  const frontMatterCount = (hasFrontCover ? 1 : 0) + 1 /* title */ + (hasAbout ? 1 : 0) + 1 /* toc */ + (hasBodyImage ? 1 : 0);

  return (
    <UserLayout>
      {/* ── Toolbar (no-print) ── */}
      <div className="no-print py-4 flex justify-between items-center max-w-[680px] mx-auto w-full px-4">
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button
              variant={isEditingCustomImages ? "secondary" : "outline"}
              size="sm"
              onClick={() => setIsEditingCustomImages(!isEditingCustomImages)}
            >
              {isEditingCustomImages
                ? <><Check className="w-4 h-4 mr-1" /> Done Editing</>
                : <><Pencil className="w-4 h-4 mr-1" /> Customize Images</>}
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setLocation("/ebook/convert")} size="sm" className="gap-2">
            <FileDown className="w-4 h-4" />
            Export / Convert
          </Button>
          <Button onClick={handleDownload} size="sm" className="gap-2">
            <Download className="w-4 h-4" />
            Download PDF
          </Button>
        </div>
      </div>

      {/* ── Book Reader ── */}
      <div className="book-reader">

        {/* 1. Front Cover */}
        {ebook.frontCoverUrl && (
          <BookPage noPadding>
            <img
              src={ebook.frontCoverUrl}
              alt="Front Cover"
              className="w-full h-full object-cover block"
            />
          </BookPage>
        )}

        {/* 2. Title Page */}
        <BookPage className="book-page--title flex flex-col items-center justify-center text-center">
          <CustomizableImage
            src={ebook.headerImageUrl}
            alt="Header"
            section="header"
            isEditing={isEditingCustomImages}
            onUpload={handleImageUpload}
            className="w-40 h-40 mx-auto mb-10 object-contain"
          />
          <h1 className="text-4xl md:text-5xl font-serif font-bold text-primary leading-tight tracking-tight mb-4">
            {ebook.title}
          </h1>
          <h2 className="text-lg md:text-xl font-serif text-muted-foreground italic mb-10">
            {ebook.subtitle}
          </h2>
          <div className="w-16 h-[2px] bg-accent mx-auto mb-10 rounded-full" />
          <p className="text-xs tracking-[0.25em] uppercase font-semibold text-primary/70">
            by {ebook.authorName}
          </p>
        </BookPage>

        {/* 3. About the Author (sidebar content) */}
        {(ebook.sidebarContent || ebook.sidebarImageUrl) && (
          <BookPage className="flex flex-col items-center justify-center">
            <h2 className="text-2xl font-serif font-bold text-primary text-center mb-8 tracking-tight">
              About the Author
            </h2>
            <div className="w-12 h-[2px] bg-accent mx-auto mb-8 rounded-full" />
            <CustomizableImage
              src={ebook.sidebarImageUrl}
              alt="Sidebar Artwork"
              section="sidebar"
              isEditing={isEditingCustomImages}
              onUpload={handleImageUpload}
              className="w-40 h-40 mx-auto mb-8 rounded-full object-cover border-4 border-accent/20 shadow-sm"
            />
            {ebook.sidebarContent && (
              <div className="max-w-sm mx-auto font-serif italic text-muted-foreground text-center text-base leading-relaxed">
                {renderContent(ebook.sidebarContent)}
              </div>
            )}
          </BookPage>
        )}

        {/* 4. Table of Contents */}
        <BookPage>
          <h2 className="text-3xl font-serif font-bold text-primary border-b-2 border-accent pb-3 mb-10 tracking-tight">
            Contents
          </h2>
          <ol className="space-y-0 list-none p-0 m-0">
            {pages?.map((page: EbookPage, idx: number) => (
              <li
                key={page.id}
                className="flex items-baseline border-b border-border/40 py-3.5 gap-4 text-base font-serif"
              >
                <span className="font-bold text-accent min-w-[1.75rem] text-right shrink-0">{idx + 1}</span>
                <span className="flex-1 text-foreground/80">
                  {page.chapterNumber
                    ? <><span className="font-semibold text-foreground">Audit {page.chapterNumber}</span> — {cleanTitle(page.title, page.chapterNumber)}</>
                    : page.title}
                </span>
              </li>
            ))}
          </ol>
        </BookPage>

        {/* 5. Body Image (optional full-bleed image spread) */}
        {ebook.bodyImageUrl && (
          <BookPage noPadding className="book-page--image-spread">
            <CustomizableImage
              src={ebook.bodyImageUrl}
              alt="Body Section"
              section="body"
              isEditing={isEditingCustomImages}
              onUpload={handleImageUpload}
              className="w-full h-full"
            />
          </BookPage>
        )}

        {/* 6. Book Sections — one page per section */}
        {pages?.map((page: EbookPage, idx: number) => (
          <BookPage key={page.id}>
            {/* Running head */}
            <div className="flex items-center justify-between mb-10 pb-3 border-b border-border/40">
              <span className="text-xs tracking-[0.2em] uppercase font-semibold text-muted-foreground/60 font-sans">
                {ebook.title}
              </span>
              {page.chapterNumber && (
                <span className="text-xs tracking-[0.2em] uppercase font-semibold text-accent font-sans">
                  Audit {page.chapterNumber}
                </span>
              )}
            </div>

            {/* Section title block */}
            <div className="mb-8">
              <h2 className="text-3xl font-serif font-bold text-foreground leading-tight tracking-tight">
                {cleanTitle(page.title, page.chapterNumber)}
              </h2>
              <div className="w-10 h-[2px] bg-accent mt-4 rounded-full" />
            </div>

            {/* Section image */}
            {page.imageUrl && (
              <img
                src={page.imageUrl}
                alt={page.title}
                className="audit-print-image w-full rounded-sm object-cover mb-8"
                style={{ maxHeight: '260px' }}
              />
            )}

            {/* Content */}
            <div className="font-serif text-[0.975rem]">
              {renderContent(page.content)}
            </div>

            {/* Page number */}
            <div className="absolute bottom-8 left-0 right-0 text-center">
              <span className="text-xs text-muted-foreground/50 font-sans tracking-widest">
                {frontMatterCount + idx + 1}
              </span>
            </div>
          </BookPage>
        ))}

        {/* 7. Colophon / Footer page */}
        <BookPage className="flex flex-col items-center justify-center text-center">
          <CustomizableImage
            src={ebook.footerImageUrl}
            alt="Footer Logo/Imprint"
            section="footer"
            isEditing={isEditingCustomImages}
            onUpload={handleImageUpload}
            className="w-24 h-24 mx-auto mb-8 object-contain"
          />
          {ebook.footerContent && (
            <div className="max-w-xs mx-auto text-sm text-muted-foreground font-serif mb-8">
              {renderContent(ebook.footerContent)}
            </div>
          )}
          <div className="w-10 h-[2px] bg-accent mx-auto mb-6 rounded-full" />
          <p className="text-xs tracking-[0.2em] uppercase text-muted-foreground/60 font-sans">
            &copy; {new Date().getFullYear()} {ebook.authorName}. All rights reserved.
          </p>
        </BookPage>

        {/* 8. Back Cover */}
        {ebook.backCoverUrl && (
          <BookPage noPadding>
            <img
              src={ebook.backCoverUrl}
              alt="Back Cover"
              className="w-full h-full object-cover block"
            />
          </BookPage>
        )}

      </div>
    </UserLayout>
  );
}

// Helper to convert hex #ff0000 to HSL space-separated "0 100% 50%"
function hexToHsl(hex: string) {
  hex = hex.replace(/^#/, '');
  if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];

  let r = parseInt(hex.substring(0, 2), 16) / 255;
  let g = parseInt(hex.substring(2, 4), 16) / 255;
  let b = parseInt(hex.substring(4, 6), 16) / 255;

  let max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;

  if (max !== min) {
    let d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}
