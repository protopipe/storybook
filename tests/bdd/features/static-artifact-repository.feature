@tooling @repository
Feature: Generate a static component artifact repository
  As a frontend developer
  I want a YAML-indexed repository containing several component packages and versions
  So that GitHub Pages can distribute artifacts like a static Helm repository

  Rule: A repository exposes multiple packages and versions using relative links
    Example: Generate a repository for a GitHub Pages project path
      Given a repository list contains card versions "1.0.0" and "2.0.0" and badge version "1.0.0"
      When I generate the static artifact repository
      Then its YAML index exposes all three versions with matching archive digests
      And the packages can be fetched beneath a GitHub Pages project path

  Rule: Regeneration preserves existing immutable versions
    Example: Add a version without relisting old inputs
      Given an existing repository contains card version "1.0.0"
      When I generate it with only card version "2.0.0" in the input list
      Then both card versions are still available

  Rule: A published identity and version cannot change content
    Example: Reject conflicting content without changing the repository
      Given an existing repository contains card version "1.0.0"
      When I attempt to publish different content as card version "1.0.0"
      Then generation fails with a version conflict
      And the previous repository remains unchanged

  Rule: Invalid inputs do not replace the generated repository
    Example: Reject an archive with modified content
      Given an existing repository contains card version "1.0.0"
      When I attempt to add an archive with invalid file checksums
      Then generation fails with a checksum error
      And the previous repository remains unchanged
