"""SEO invariants; offline, no external services or credentials."""
import re
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlparse
import json

ROOT = Path(__file__).resolve().parent.parent
BASE = 'https://purveyor.site'
NS = {'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
SOURCES = {
 'https://mxtm.substack.com/p/tailor-yourself',
 'https://mxtm.substack.com/p/purveyorsite-20-the-commercial-implications',
 'https://mxtm.substack.com/p/purveyorsite-ahora-se-adapta',
}
class Head(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.canon=[];self.meta={};self.titles=0;self.in_head=False;self.head_end=False;self.lang=None;self.bad=[]
        self.feed(text)
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=='html': self.lang=a.get('lang')
        if tag=='head': self.in_head=True
        if tag=='title': self.titles+=1
        if tag=='link' and a.get('rel')=='canonical':
            self.canon.append(a.get('href'))
            if not self.in_head:self.bad.append('canonical outside head')
        if tag=='meta':
            k=a.get('name') or a.get('property')
            if k:
                self.meta.setdefault(k,[]).append(a.get('content'))
                if k in ('description','og:url','og:title') and not self.in_head:self.bad.append(k+' outside head')
    def handle_endtag(self, tag):
        if tag=='head':self.in_head=False;self.head_end=True

def article_urls(text):
    return re.findall(r'href="(https://mxtm.substack.com/p/[^"]+)"',text)
class SEO(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.urls=[n.text for n in ET.parse(ROOT/'sitemap.xml').findall('s:url/s:loc',NS)]
    def test_sitemap_routes_and_robots(self):
        expected={'/','/contact/','/corpus/','/mxtm-library/','/oracle/','/open-wound-project/'}
        expected.update('/'+str(x.relative_to(ROOT)) for x in (ROOT/'mxtm-library/pages').glob('*.html'))
        self.assertEqual(set(self.urls),{BASE+x for x in expected})
        self.assertEqual(len(self.urls),len(set(self.urls)))
        self.assertIn('Sitemap: '+BASE+'/sitemap.xml',(ROOT/'robots.txt').read_text())
        self.assertNotIn('Disallow: /',(ROOT/'robots.txt').read_text())
    def test_canonical_and_social_metadata(self):
        for url in self.urls:
            with self.subTest(url=url):
                route=urlparse(url).path;p=ROOT/route.lstrip('/')
                if route.endswith('/'):p=p/'index.html'
                self.assertTrue(p.is_file())
                h=Head(p.read_text())
                self.assertEqual(h.canon,[url])
                self.assertEqual(h.titles,1)
                self.assertTrue(h.head_end)
                self.assertEqual(h.bad,[])
                for k in ('description','og:title','og:description','og:url','og:type','og:site_name'):
                    self.assertEqual(len(h.meta.get(k,[])),1,k)
                    self.assertTrue(h.meta[k][0])
                self.assertEqual(h.meta['og:url'],[url])
                for img in h.meta.get('og:image',[]):
                    self.assertEqual(urlparse(img).netloc,'purveyor.site')
                    self.assertTrue((ROOT/urlparse(img).path.lstrip('/')).is_file())
    def test_library_source_integrity(self):
        s=(ROOT/'mxtm-library/index.html').read_text()
        archive=s.split('id="archive"',1)[1].split('</section>',1)[0]
        urls=article_urls(archive)
        self.assertEqual(len(urls),len(set(urls)))
        self.assertEqual(len(urls),int(re.search(r'(\d+) public posts, newest first',archive)[1]))
        self.assertTrue(SOURCES.issubset(set(urls)))
        for sid,slug in [('english','04-english'),('espanol','06-espanol')]:
            section=s.split('id="'+sid+'"',1)[1].split('</section>',1)[0]
            a=article_urls(section);b=article_urls((ROOT/f'mxtm-library/pages/{slug}.html').read_text())
            self.assertEqual(a,b)
            self.assertEqual(len(a),int(re.search(r'(\d+) posts, newest first',section)[1]))
        for p in (ROOT/'mxtm-library/pages').glob('*.html'):
            self.assertIn('href="pages/'+p.name+'"',s)
    def test_static_languages(self):
        for file,lang in [('04-english','en'),('05-francais','fr-CA'),('06-espanol','es-MX')]:
            self.assertEqual(Head((ROOT/f'mxtm-library/pages/{file}.html').read_text()).lang,lang)
    def test_truthful_demo_and_website_schema(self):
        h=Head((ROOT/'open-wound-project/index.html').read_text())
        self.assertIn('simulated',h.meta['description'][0])
        self.assertIn('no real',h.meta['description'][0])
        s=(ROOT/'index.html').read_text()
        ld=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',s,re.S)[1])
        self.assertEqual(ld['@type'],'WebSite')
        self.assertEqual(ld['url'],BASE+'/')
        self.assertEqual(ld['publisher']['@type'],'Person')
        self.assertNotIn('offers',ld)

if __name__=='__main__':unittest.main()
