@tooling @cdn
Feature: Publish direct CDN resources alongside component archives
  As a frontend developer
  I want static resources in a separate repository root folder
  So that browsers can retrieve them without unpacking the component archive

  Rule: Archive downloads and CDN resources occupy separate root folders
    Example: Publish a component with runtime resources and supporting sources
      Given a component archive has CSS, JavaScript, images and supporting source files
      When I generate its CDN repository
      Then its archive remains downloadable under packages
      And only declared CSS, JavaScript and images appear under cdn
      And the repository page has a separate static resources section

  Rule: New component resources use asset type and full versioned component ID
    Example: Publish assets for a versioned component
      Given a versioned component archive declares CSS, JavaScript and nested media
      When I generate its CDN repository
      Then CSS and JavaScript use flat component ID filenames
      And images and media use a component ID directory
      And every component CDN URL returns its original bytes

  Rule: Retained legacy packages preserve their existing CDN URLs
    Example: Retain a previously published package layout
      Given a component archive has CSS, JavaScript, images and supporting source files
      When I generate its CDN repository
      Then every CDN URL returns its original bytes beneath a project path
      And the stylesheet image and JavaScript import resolve within that version

  Rule: Regeneration retains previous versioned CDN resources
    Example: Publish a new version without relisting the original
      Given a CDN repository already contains card version "1.0.0"
      When I add card version "2.0.0" without relisting the original
      Then both versions keep their own CDN URLs and bytes

  Rule: Archive-only indexes can gain a CDN section
    Example: Upgrade an existing repository
      Given an archive-only repository contains card version "1.0.0"
      When I regenerate it without new package inputs
      Then the retained version has verified direct CDN resources

  Rule: Corrupt published CDN resources are not silently replaced
    Example: Detect a changed published stylesheet
      Given a CDN repository already contains card version "1.0.0"
      When I regenerate it after its published stylesheet was modified
      Then CDN generation fails identifying the corrupted resource
      And its previous generated files remain unchanged
