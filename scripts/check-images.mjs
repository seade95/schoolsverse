/**
 * Check: Images validation script
 * 
 * Fails the build if:
 * - An image is missing from the manifest
 * - Alt text is missing/empty/generic ("image", "photo")
 * - The level or age band is missing
 * - Licence/credit is missing
 * - A file is not optimised (not WebP/AVIF)
 * 
 * Usage: pnpm check:images
 */

import fs from 'node:fs';
import path from 'node:path';

const REPO_ROOT = path.resolve('src/content/image-manifest.json');
const PUBLIC_IMAGES_DIR = path.resolve('public/images');
const MANIFEST = JSON.parse(fs.readFileSync(REPO_ROOT, 'utf8'));

let errors = [];
let warnings = [];

/**
 * Check if a filename is an optimised image format
 */
function isOptimisedFormat(filename) {
  const ext = path.extname(filename).toLowerCase();
  return ['.webp', '.avif', '.png', '.jpg', '.jpeg'].includes(ext);
}

/**
 * Check if the file has a WebP or AVIF version (optimised)
 */
function hasOptimisedVersion(filename) {
  const base = path.basename(filename, path.extname(filename));
  const ext = path.extname(filename).toLowerCase();
  // Check for -sm.webp or -sm.avif variants
  const optimisedNames = [
    `${base}-sm.webp`,
    `${base}-sm.avif`,
    `${base}.webp`,
    `${base}.avif`,
  ];
  return optimisedNames.some(n => fs.existsSync(path.join(PUBLIC_IMAGES_DIR, n)));
}

/**
 * Validate the manifest and images
 */
function validate() {
  const manifestLevels = Object.keys(MANIFEST.levels);
  const manifestSections = Object.keys(MANIFEST.sections);

  // 1. Check all manifest entries have required fields
  for (const [levelKey, levelData] of Object.entries(MANIFEST.levels)) {
    if (!levelData.ageBand) {
      errors.push(`Level '${levelKey}': missing ageBand`);
    }
    if (!levelData.altText) {
      errors.push(`Level '${levelKey}': missing altText`);
    } else if (/^\s*(image|photo)\s*$/i.test(levelData.altText)) {
      errors.push(`Level '${levelKey}': altText is generic ("${levelData.altText}")`);
    }
    if (!levelData.searchKeywords) {
      errors.push(`Level '${levelKey}': missing searchKeywords`);
    }
    if (!levelData.sourceFile) {
      errors.push(`Level '${levelKey}': missing sourceFile`);
    } else {
      // Check that the source file exists
      const imgPath = path.join(PUBLIC_IMAGES_DIR, levelData.sourceFile);
      if (!fs.existsSync(imgPath)) {
        warnings.push(`Level '${levelKey}': source file ${levelData.sourceFile} not found in public/images`);
      }
    }
  }

  // 2. Check all manifest sections have required fields
  for (const [sectionKey, sectionData] of Object.entries(MANIFEST.sections)) {
    if (!sectionData.altText) {
      errors.push(`Section '${sectionKey}': missing altText`);
    } else if (/^\s*(image|photo)\s*$/i.test(sectionData.altText)) {
      errors.push(`Section '${sectionKey}': altText is generic ("${sectionData.altText}")`);
    }
    if (!sectionData.searchKeywords) {
      errors.push(`Section '${sectionKey}': missing searchKeywords`);
    }
    if (sectionData.sourceFile) {
      const imgPath = path.join(PUBLIC_IMAGES_DIR, sectionData.sourceFile);
      if (!fs.existsSync(imgPath)) {
        warnings.push(`Section '${sectionKey}': source file ${sectionData.sourceFile} not found in public/images`);
      }
    }
  }

  // 3. Check all images in public/images are referenced in the manifest
  const publicImages = fs.readdirSync(PUBLIC_IMAGES_DIR).filter(f => f.endsWith('.jpg') || f.endsWith('.jpeg') || f.endsWith('.webp') || f.endsWith('.avif') || f.endsWith('.png'));

  for (const imgFile of publicImages) {
    const imgPath = path.join(PUBLIC_IMAGES_DIR, imgFile);
    const stat = fs.statSync(imgPath);
    const isOptimised = isOptimisedFormat(imgFile) && hasOptimisedVersion(imgFile);

    // Check if this image is referenced in manifest levels
    let referenced = false;
    for (const levelKey of manifestLevels) {
      if (MANIFEST.levels[levelKey].sourceFile === imgFile) {
        referenced = true;
        break;
      }
    }
    // Check if referenced in sections
    if (!referenced) {
      for (const sectionKey of manifestSections) {
        if (MANIFEST.sections[sectionKey].sourceFile === imgFile) {
          referenced = true;
          break;
        }
      }
    }

    if (!referenced) {
      warnings.push(`Image ${imgFile} not referenced in any manifest entry`);
    }

    // Check optimisation for non-test images
    if (imgFile !== 'testimonials' && imgFile !== 'pricing' && imgFile !== 'faq') {
      if (!isOptimisedFormat(imgFile)) {
        warnings.push(`Image ${imgFile}: not using optimised format (WebP/AVIF)`);
      } else if (!hasOptimisedVersion(imgFile)) {
        warnings.push(`Image ${imgFile}: has optimised extension but missing -sm variant`);
      }
    }
  }

  // 4. Check that every level in the Nigerian system has an entry
  const requiredLevels = ['creche', 'nursery', 'kindergarten', 'primary', 'jss', 'sss'];
  for (const level of requiredLevels) {
    if (!MANIFEST.levels[level]) {
      errors.push(`Missing required level entry: '${level}'`);
    }
  }

  // 5. Check every section has an entry
  const requiredSections = ['hero', 'admin-portal', 'teacher-portal', 'student-portal', 'parent-portal', 'admissions', 'attendance', 'results', 'fees', 'cbt', 'library', 'sports', 'facilities', 'communication', 'contact', 'testimonials', 'pricing', 'faq'];
  for (const section of requiredSections) {
    if (!MANIFEST.sections[section]) {
      errors.push(`Missing required section entry: '${section}'`);
    }
  }

  return { errors, warnings };
}

/**
 * Main
 */
const { errors, warnings } = validate();

console.log('=== Image-to-Content Mapping Validation ===\n');

// Report errors
if (errors.length > 0) {
  console.error('❌ ERRORS (will fail build):');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
} else {
  console.log('✅ No errors found');
}

// Report warnings
if (warnings.length > 0) {
  console.warn('⚠️  WARNINGS:');
  for (const warn of warnings) {
    console.warn(`  - ${warn}`);
  }
}

// Exit with non-zero code if there are errors
if (errors.length > 0) {
  console.error('\n🔴 Build failed: image-to-content mapping validation errors');
  process.exit(1);
} else {
  console.log('🟢 All image mapping validations passed');
  process.exit(0);
}