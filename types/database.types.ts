export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      // code_ciphertext, last_sent_at, send_count: migration
      // 20261224000000_admin_login_resilience.sql (v1.31.0).
      admin_otp_codes: {
        Row: {
          attempts: number
          code_ciphertext: string | null
          code_hash: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          last_sent_at: string | null
          send_count: number
          user_id: string
        }
        Insert: {
          attempts?: number
          code_ciphertext?: string | null
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          last_sent_at?: string | null
          send_count?: number
          user_id: string
        }
        Update: {
          attempts?: number
          code_ciphertext?: string | null
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          last_sent_at?: string | null
          send_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_otp_codes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      // Migration 20261224000000_admin_login_resilience.sql (v1.31.0).
      admin_login_events: {
        Row: {
          created_at: string
          detail: string | null
          event: string
          id: number
          provider_message_id: string | null
          recipient_masked: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          detail?: string | null
          event: string
          id?: never
          provider_message_id?: string | null
          recipient_masked?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          detail?: string | null
          event?: string
          id?: never
          provider_message_id?: string | null
          recipient_masked?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_login_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      // Migration 20261224000000_admin_login_resilience.sql (v1.31.0).
      admin_recovery_codes: {
        Row: {
          code_hash: string
          created_at: string
          expires_at: string
          id: string
          used_at: string | null
          user_id: string
        }
        Insert: {
          code_hash: string
          created_at?: string
          expires_at: string
          id?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          code_hash?: string
          created_at?: string
          expires_at?: string
          id?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_recovery_codes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admins: {
        Row: {
          user_id: string
        }
        Insert: {
          user_id: string
        }
        Update: {
          user_id?: string
        }
        Relationships: []
      }
      cache_metrics: {
        Row: {
          date: string
          estimated_bytes_saved: number
          estimated_bytes_spent: number
          hits: number
          id: string
          misses: number
          route: string
        }
        Insert: {
          date?: string
          estimated_bytes_saved?: number
          estimated_bytes_spent?: number
          hits?: number
          id?: string
          misses?: number
          route: string
        }
        Update: {
          date?: string
          estimated_bytes_saved?: number
          estimated_bytes_spent?: number
          hits?: number
          id?: string
          misses?: number
          route?: string
        }
        Relationships: []
      }
      complaint_media: {
        Row: {
          complaint_id: string
          created_at: string
          display_order: number
          id: string
          kind: string
          storage_path: string
        }
        Insert: {
          complaint_id: string
          created_at?: string
          display_order?: number
          id?: string
          kind: string
          storage_path: string
        }
        Update: {
          complaint_id?: string
          created_at?: string
          display_order?: number
          id?: string
          kind?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "complaint_media_complaint_id_fkey"
            columns: ["complaint_id"]
            isOneToOne: false
            referencedRelation: "complaints"
            referencedColumns: ["id"]
          },
        ]
      }
      complaints: {
        Row: {
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          description: string
          expires_at: string
          id: string
          is_expired: boolean
          location: string | null
          reference_link: string | null
          status: string
          title: string | null
        }
        Insert: {
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          description: string
          expires_at: string
          id?: string
          is_expired?: boolean
          location?: string | null
          reference_link?: string | null
          status?: string
          title?: string | null
        }
        Update: {
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          description?: string
          expires_at?: string
          id?: string
          is_expired?: boolean
          location?: string | null
          reference_link?: string | null
          status?: string
          title?: string | null
        }
        Relationships: []
      }
      cta_buttons: {
        Row: {
          color: string | null
          created_at: string
          display_order: number
          id: string
          label: string
          url: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          display_order?: number
          id?: string
          label: string
          url: string
        }
        Update: {
          color?: string | null
          created_at?: string
          display_order?: number
          id?: string
          label?: string
          url?: string
        }
        Relationships: []
      }
      dashboard_activity_logs: {
        Row: {
          action: string
          created_at: string
          details: string
          entity_id: string | null
          entity_type: string
          id: string
          user_email: string
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          details: string
          entity_id?: string | null
          entity_type: string
          id?: string
          user_email: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          user_email?: string
          user_id?: string | null
        }
        Relationships: []
      }
      // email_inbound, email_messages, email_settings: added by hand from
      // supabase/migrations/20261017000000_email_system.sql (not yet
      // applied live). Regenerate with `npm run update-types` once it is.
      // email_settings.appearance_*: added by hand from
      // supabase/migrations/20261223010000_email_appearance.sql, and
      // posts.language/title_en and site_settings.home_title from
      // 20261223000000_post_language_and_home_title.sql (both applied live
      // 2026-12-23). email_settings.appearance_logo_enabled/_align from
      // 20261223020000_email_logo_controls.sql (applied live 2026-12-23; the
      // code still treats them as optional for older databases).
      email_inbound: {
        Row: {
          attachments: Json
          auth_dkim: string | null
          auth_dmarc: string | null
          auth_spf: string | null
          body_error: string | null
          body_fetch_attempts: number
          body_status: string
          body_truncated: boolean
          cc_addresses: string[]
          created_at: string
          from_address: string
          from_name: string | null
          html_body: string | null
          id: string
          is_read: boolean
          message_id: string | null
          provider_email_id: string
          received_at: string
          reply_to_addresses: string[]
          subject: string | null
          text_body: string | null
          to_addresses: string[]
          trashed_at: string | null
          trashed_by: string | null
        }
        Insert: {
          attachments?: Json
          auth_dkim?: string | null
          auth_dmarc?: string | null
          auth_spf?: string | null
          body_error?: string | null
          body_fetch_attempts?: number
          body_status?: string
          body_truncated?: boolean
          cc_addresses?: string[]
          created_at?: string
          from_address: string
          from_name?: string | null
          html_body?: string | null
          id?: string
          is_read?: boolean
          message_id?: string | null
          provider_email_id: string
          received_at: string
          reply_to_addresses?: string[]
          subject?: string | null
          text_body?: string | null
          to_addresses?: string[]
          trashed_at?: string | null
          trashed_by?: string | null
        }
        Update: {
          attachments?: Json
          auth_dkim?: string | null
          auth_dmarc?: string | null
          auth_spf?: string | null
          body_error?: string | null
          body_fetch_attempts?: number
          body_status?: string
          body_truncated?: boolean
          cc_addresses?: string[]
          created_at?: string
          from_address?: string
          from_name?: string | null
          html_body?: string | null
          id?: string
          is_read?: boolean
          message_id?: string | null
          provider_email_id?: string
          received_at?: string
          reply_to_addresses?: string[]
          subject?: string | null
          text_body?: string | null
          to_addresses?: string[]
          trashed_at?: string | null
          trashed_by?: string | null
        }
        Relationships: []
      }
      email_messages: {
        Row: {
          attempts: number
          body_html: string | null
          body_text: string | null
          claimed_at: string | null
          complaint_id: string | null
          created_at: string
          created_by: string | null
          dedupe_key: string
          extra_headers: Json | null
          first_attempt_at: string | null
          from_header: string | null
          id: string
          inbound_id: string | null
          kind: string
          last_error: string | null
          last_event_at: string | null
          next_attempt_at: string
          provider_message_id: string | null
          queued_at: string | null
          reply_to: string | null
          sent_at: string | null
          status: string
          subject: string | null
          to_addresses: string[]
          trashed_at: string | null
          trashed_by: string | null
          updated_at: string
        }
        Insert: {
          attempts?: number
          body_html?: string | null
          body_text?: string | null
          claimed_at?: string | null
          complaint_id?: string | null
          created_at?: string
          created_by?: string | null
          dedupe_key: string
          extra_headers?: Json | null
          first_attempt_at?: string | null
          from_header?: string | null
          id?: string
          inbound_id?: string | null
          kind: string
          last_error?: string | null
          last_event_at?: string | null
          next_attempt_at?: string
          provider_message_id?: string | null
          queued_at?: string | null
          reply_to?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          to_addresses?: string[]
          trashed_at?: string | null
          trashed_by?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          body_html?: string | null
          body_text?: string | null
          claimed_at?: string | null
          complaint_id?: string | null
          created_at?: string
          created_by?: string | null
          dedupe_key?: string
          extra_headers?: Json | null
          first_attempt_at?: string | null
          from_header?: string | null
          id?: string
          inbound_id?: string | null
          kind?: string
          last_error?: string | null
          last_event_at?: string | null
          next_attempt_at?: string
          provider_message_id?: string | null
          queued_at?: string | null
          reply_to?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          to_addresses?: string[]
          trashed_at?: string | null
          trashed_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_messages_complaint_id_fkey"
            columns: ["complaint_id"]
            isOneToOne: false
            referencedRelation: "complaints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_messages_inbound_id_fkey"
            columns: ["inbound_id"]
            isOneToOne: false
            referencedRelation: "email_inbound"
            referencedColumns: ["id"]
          },
        ]
      }
      email_settings: {
        Row: {
          appearance_accent_color: string | null
          appearance_footer_text: string | null
          appearance_header_color: string | null
          appearance_logo_align: string | null
          appearance_logo_enabled: boolean
          appearance_logo_height: number | null
          appearance_logo_path: string | null
          appearance_logo_size: string | null
          appearance_logo_url: string | null
          appearance_logo_width: number | null
          appearance_show_brand_name: boolean
          appearance_show_website_link: boolean
          citizen_confirmation_enabled: boolean
          id: string
          office_notification_email: string | null
          office_notification_enabled: boolean
          reminder_frequency: string
          reminder_interval: number
          reminder_month_day: number
          reminder_schedule_updated_at: string
          reminder_start_date: string
          reminder_time: string
          reminder_timezone: string
          reminder_weekday: number
          reminders_enabled: boolean
          reply_to: string | null
          scheduler_last_run_at: string | null
          sender_address: string | null
          sender_name: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          appearance_accent_color?: string | null
          appearance_footer_text?: string | null
          appearance_header_color?: string | null
          appearance_logo_align?: string | null
          appearance_logo_enabled?: boolean
          appearance_logo_height?: number | null
          appearance_logo_path?: string | null
          appearance_logo_size?: string | null
          appearance_logo_url?: string | null
          appearance_logo_width?: number | null
          appearance_show_brand_name?: boolean
          appearance_show_website_link?: boolean
          citizen_confirmation_enabled?: boolean
          id?: string
          office_notification_email?: string | null
          office_notification_enabled?: boolean
          reminder_frequency?: string
          reminder_interval?: number
          reminder_month_day?: number
          reminder_schedule_updated_at?: string
          reminder_start_date?: string
          reminder_time?: string
          reminder_timezone?: string
          reminder_weekday?: number
          reminders_enabled?: boolean
          reply_to?: string | null
          scheduler_last_run_at?: string | null
          sender_address?: string | null
          sender_name?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          appearance_accent_color?: string | null
          appearance_footer_text?: string | null
          appearance_header_color?: string | null
          appearance_logo_align?: string | null
          appearance_logo_enabled?: boolean
          appearance_logo_height?: number | null
          appearance_logo_path?: string | null
          appearance_logo_size?: string | null
          appearance_logo_url?: string | null
          appearance_logo_width?: number | null
          appearance_show_brand_name?: boolean
          appearance_show_website_link?: boolean
          citizen_confirmation_enabled?: boolean
          id?: string
          office_notification_email?: string | null
          office_notification_enabled?: boolean
          reminder_frequency?: string
          reminder_interval?: number
          reminder_month_day?: number
          reminder_schedule_updated_at?: string
          reminder_start_date?: string
          reminder_time?: string
          reminder_timezone?: string
          reminder_weekday?: number
          reminders_enabled?: boolean
          reply_to?: string | null
          scheduler_last_run_at?: string | null
          sender_address?: string | null
          sender_name?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      feature_media: {
        Row: {
          caption: string | null
          created_at: string
          display_order: number
          feature_id: string
          id: string
          kind: Database["public"]["Enums"]["media_kind"]
          public_url: string
          storage_path: string
          title: string | null
        }
        Insert: {
          caption?: string | null
          created_at?: string
          display_order?: number
          feature_id: string
          id?: string
          kind: Database["public"]["Enums"]["media_kind"]
          public_url: string
          storage_path: string
          title?: string | null
        }
        Update: {
          caption?: string | null
          created_at?: string
          display_order?: number
          feature_id?: string
          id?: string
          kind?: Database["public"]["Enums"]["media_kind"]
          public_url?: string
          storage_path?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feature_media_feature_id_fkey"
            columns: ["feature_id"]
            isOneToOne: false
            referencedRelation: "features"
            referencedColumns: ["id"]
          },
        ]
      }
      features: {
        Row: {
          body_markdown: string | null
          created_at: string
          created_by: string | null
          display_order: number
          id: string
          is_published: boolean
          slideshow_interval: number
          subtitle: string | null
          title: string
          type: Database["public"]["Enums"]["feature_type"]
          updated_at: string
        }
        Insert: {
          body_markdown?: string | null
          created_at?: string
          created_by?: string | null
          display_order?: number
          id?: string
          is_published?: boolean
          slideshow_interval?: number
          subtitle?: string | null
          title: string
          type: Database["public"]["Enums"]["feature_type"]
          updated_at?: string
        }
        Update: {
          body_markdown?: string | null
          created_at?: string
          created_by?: string | null
          display_order?: number
          id?: string
          is_published?: boolean
          slideshow_interval?: number
          subtitle?: string | null
          title?: string
          type?: Database["public"]["Enums"]["feature_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "features_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      footer_blocks: {
        Row: {
          body: string | null
          created_at: string
          display_order: number
          id: string
          title: string | null
          type: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          display_order?: number
          id?: string
          title?: string | null
          type: string
        }
        Update: {
          body?: string | null
          created_at?: string
          display_order?: number
          id?: string
          title?: string | null
          type?: string
        }
        Relationships: []
      }
      footer_links: {
        Row: {
          created_at: string
          display_order: number
          footer_block_id: string
          id: string
          label: string
          url: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          footer_block_id: string
          id?: string
          label: string
          url: string
        }
        Update: {
          created_at?: string
          display_order?: number
          footer_block_id?: string
          id?: string
          label?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "footer_links_footer_block_id_fkey"
            columns: ["footer_block_id"]
            isOneToOne: false
            referencedRelation: "footer_blocks"
            referencedColumns: ["id"]
          },
        ]
      }
      header_actions: {
        Row: {
          bg_color: string | null
          created_at: string
          display_order: number
          icon: string
          id: string
          is_visible: boolean
          label: string
          position: string
          style: string
          text_color: string | null
          url: string
        }
        Insert: {
          bg_color?: string | null
          created_at?: string
          display_order?: number
          icon?: string
          id?: string
          is_visible?: boolean
          label?: string
          position?: string
          style?: string
          text_color?: string | null
          url: string
        }
        Update: {
          bg_color?: string | null
          created_at?: string
          display_order?: number
          icon?: string
          id?: string
          is_visible?: boolean
          label?: string
          position?: string
          style?: string
          text_color?: string | null
          url?: string
        }
        Relationships: []
      }
      integration_settings: {
        Row: {
          id: string
          meta_app_id: string | null
          meta_app_secret: string | null
          updated_at: string
        }
        Insert: {
          id?: string
          meta_app_id?: string | null
          meta_app_secret?: string | null
          updated_at?: string
        }
        Update: {
          id?: string
          meta_app_id?: string | null
          meta_app_secret?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      nav_links: {
        Row: {
          created_at: string
          display_order: number
          id: string
          is_visible: boolean
          label: string
          url: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          is_visible?: boolean
          label: string
          url: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          is_visible?: boolean
          label?: string
          url?: string
        }
        Relationships: []
      }
      organizations: {
        Row: {
          created_at: string
          designation: string | null
          display_order: number
          external_url: string | null
          id: string
          logo_path: string
          logo_url: string
          name: string
        }
        Insert: {
          created_at?: string
          designation?: string | null
          display_order?: number
          external_url?: string | null
          id?: string
          logo_path: string
          logo_url: string
          name: string
        }
        Update: {
          created_at?: string
          designation?: string | null
          display_order?: number
          external_url?: string | null
          id?: string
          logo_path?: string
          logo_url?: string
          name?: string
        }
        Relationships: []
      }
      phases: {
        Row: {
          created_at: string
          full_content: string | null
          id: string
          is_published: boolean
          max_display_images: number
          period: string | null
          photos: Json
          slideshow_interval: number
          sort_order: number
          summary: string
          title: string
        }
        Insert: {
          created_at?: string
          full_content?: string | null
          id?: string
          is_published?: boolean
          max_display_images?: number
          period?: string | null
          photos?: Json
          slideshow_interval?: number
          sort_order?: number
          summary: string
          title: string
        }
        Update: {
          created_at?: string
          full_content?: string | null
          id?: string
          is_published?: boolean
          max_display_images?: number
          period?: string | null
          photos?: Json
          slideshow_interval?: number
          sort_order?: number
          summary?: string
          title?: string
        }
        Relationships: []
      }
      post_media: {
        Row: {
          created_at: string
          display_order: number
          id: string
          kind: Database["public"]["Enums"]["media_kind"]
          post_id: string
          public_url: string
          storage_path: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          kind: Database["public"]["Enums"]["media_kind"]
          post_id: string
          public_url: string
          storage_path: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          kind?: Database["public"]["Enums"]["media_kind"]
          post_id?: string
          public_url?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_media_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          body: string | null
          created_at: string
          created_by: string | null
          id: string
          is_pinned: boolean
          is_published: boolean
          language: string
          links: Json
          published_at: string
          show_published_time: boolean
          slideshow_interval: number
          thumbnail_path: string | null
          thumbnail_url: string | null
          title: string | null
          title_en: string | null
          updated_at: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_pinned?: boolean
          is_published?: boolean
          language?: string
          links?: Json
          published_at?: string
          show_published_time?: boolean
          slideshow_interval?: number
          thumbnail_path?: string | null
          thumbnail_url?: string | null
          title?: string | null
          title_en?: string | null
          updated_at?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_pinned?: boolean
          is_published?: boolean
          language?: string
          links?: Json
          published_at?: string
          show_published_time?: boolean
          slideshow_interval?: number
          thumbnail_path?: string | null
          thumbnail_url?: string | null
          title?: string | null
          title_en?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          admin_flag: boolean | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          is_admin: boolean
          phone: string | null
          role: string | null
        }
        Insert: {
          admin_flag?: boolean | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          is_admin?: boolean
          phone?: string | null
          role?: string | null
        }
        Update: {
          admin_flag?: boolean | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          is_admin?: boolean
          phone?: string | null
          role?: string | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          avatar_path: string | null
          avatar_url: string | null
          complaint_expiration_days: number
          footer_copyright_name: string | null
          footer_note: string | null
          footer_tagline: string | null
          gallery_interval_ms: number
          header_name: string | null
          header_subtitle: string | null
          home_title: string | null
          hero_badge_subtitle: string | null
          hero_badge_title: string | null
          hero_body: string | null
          hero_cta_label: string | null
          hero_cta_url: string | null
          hero_eyebrow: string | null
          hero_headline: string | null
          hero_image_path: string | null
          hero_image_url: string | null
          homepage_layout: Json | null
          id: string
          meta_description: string | null
          notable_works_limit: number
          office_address: string | null
          office_email: string | null
          office_hours_enabled: boolean
          office_hours_text: string | null
          org_max_per_row: number
          search_tags: string[]
          show_organizations_section: boolean
          show_phases_section: boolean
          show_posts_feed_section: boolean
          site_title: string
          theme_primary_color: string
          theme_secondary_color: string
          updated_at: string
          works_heading: string | null
          works_title: string | null
        }
        Insert: {
          avatar_path?: string | null
          avatar_url?: string | null
          complaint_expiration_days?: number
          footer_copyright_name?: string | null
          footer_note?: string | null
          footer_tagline?: string | null
          gallery_interval_ms?: number
          header_name?: string | null
          header_subtitle?: string | null
          home_title?: string | null
          hero_badge_subtitle?: string | null
          hero_badge_title?: string | null
          hero_body?: string | null
          hero_cta_label?: string | null
          hero_cta_url?: string | null
          hero_eyebrow?: string | null
          hero_headline?: string | null
          hero_image_path?: string | null
          hero_image_url?: string | null
          homepage_layout?: Json | null
          id?: string
          meta_description?: string | null
          notable_works_limit?: number
          office_address?: string | null
          office_email?: string | null
          office_hours_enabled?: boolean
          office_hours_text?: string | null
          org_max_per_row?: number
          search_tags?: string[]
          show_organizations_section?: boolean
          show_phases_section?: boolean
          show_posts_feed_section?: boolean
          site_title?: string
          theme_primary_color?: string
          theme_secondary_color?: string
          updated_at?: string
          works_heading?: string | null
          works_title?: string | null
        }
        Update: {
          avatar_path?: string | null
          avatar_url?: string | null
          complaint_expiration_days?: number
          footer_copyright_name?: string | null
          footer_note?: string | null
          footer_tagline?: string | null
          gallery_interval_ms?: number
          header_name?: string | null
          header_subtitle?: string | null
          home_title?: string | null
          hero_badge_subtitle?: string | null
          hero_badge_title?: string | null
          hero_body?: string | null
          hero_cta_label?: string | null
          hero_cta_url?: string | null
          hero_eyebrow?: string | null
          hero_headline?: string | null
          hero_image_path?: string | null
          hero_image_url?: string | null
          homepage_layout?: Json | null
          id?: string
          meta_description?: string | null
          notable_works_limit?: number
          office_address?: string | null
          office_email?: string | null
          office_hours_enabled?: boolean
          office_hours_text?: string | null
          org_max_per_row?: number
          search_tags?: string[]
          show_organizations_section?: boolean
          show_phases_section?: boolean
          show_posts_feed_section?: boolean
          site_title?: string
          theme_primary_color?: string
          theme_secondary_color?: string
          updated_at?: string
          works_heading?: string | null
          works_title?: string | null
        }
        Relationships: []
      }
      social_links: {
        Row: {
          created_at: string
          display_order: number
          id: string
          label: string | null
          platform: string
          url: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          label?: string | null
          platform?: string
          url: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          label?: string | null
          platform?: string
          url?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_admin: { Args: never; Returns: boolean }
      record_cache_event: {
        Args: { p_bytes: number; p_is_hit: boolean; p_route: string }
        Returns: undefined
      }
      record_cache_events: {
        Args: {
          p_bytes_saved: number
          p_bytes_spent: number
          p_hits: number
          p_misses: number
          p_route: string
        }
        Returns: undefined
      }
      transfer_admin_role: {
        Args: { new_admin_id: string }
        Returns: undefined
      }
    }
    Enums: {
      feature_type: "about" | "public_life_gallery" | "stats" | "custom_section"
      media_kind: "image" | "video"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      feature_type: ["about", "public_life_gallery", "stats", "custom_section"],
      media_kind: ["image", "video"],
    },
  },
} as const
