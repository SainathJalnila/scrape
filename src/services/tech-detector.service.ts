export function detectTechStack(html: string): string[] {
  const techs: string[] = [];
  const lowHtml = html.toLowerCase();
  
  if (lowHtml.includes('wp-content') || lowHtml.includes('wp-includes')) techs.push('WordPress');
  if (lowHtml.includes('next/static') || lowHtml.includes('__next')) techs.push('Next.js');
  if (lowHtml.includes('react-dom') || lowHtml.includes('react.production')) techs.push('React');
  if (lowHtml.includes('cdn.shopify.com') || lowHtml.includes('shopify-checkout')) techs.push('Shopify');
  if (lowHtml.includes('wix.com') || lowHtml.includes('wix-image')) techs.push('Wix');
  if (lowHtml.includes('squarespace.com')) techs.push('Squarespace');
  if (lowHtml.includes('drupal.org') || lowHtml.includes('drupal.min.js')) techs.push('Drupal');
  if (lowHtml.includes('joomla.org')) techs.push('Joomla');
  if (lowHtml.includes('vue.js') || lowHtml.includes('vue@')) techs.push('Vue.js');
  if (lowHtml.includes('gatsby')) techs.push('Gatsby');
  if (lowHtml.includes('bootstrap.min.css')) techs.push('Bootstrap');
  if (lowHtml.includes('tailwind.min.css') || lowHtml.includes('tailwindcss')) techs.push('TailwindCSS');
  if (lowHtml.includes('elementor')) techs.push('Elementor');
  if (lowHtml.includes('php')) {
      // Basic check for PHP, usually inside a link or form action
      if (lowHtml.includes('.php')) techs.push('PHP');
  }

  return techs.length > 0 ? techs : ['Static HTML/Other'];
}
