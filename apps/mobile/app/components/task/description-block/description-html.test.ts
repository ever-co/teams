import { safeDescriptionHtml } from './description-html';

describe("the HTML of a task's description, before the editor draws it", () => {
	it('keeps the formatting, links and images the web and mobile editors write', () => {
		const written = [
			'<h2>Plan</h2><p>Bring <strong>green</strong> &amp; <em>blue</em> paint<br></p>',
			'<p style="text-align: center">Middle</p><p class="ql-align-right">Right</p>',
			'<p><span style="color: rgb(230, 0, 0);">Red</span> <u>under</u> <s>out</s></p>',
			'<p><a href="https://example.com/a?b=1&amp;c=2" rel="noopener" target="_blank">link</a></p>',
			'<p><a href="mailto:marie@example.com">mail</a> <a href="/task/1">task</a> <a href="#top">top</a></p>',
			'<img src="https://example.com/a.png" alt="A" width="20"><img src="data:image/png;base64,AAAA">',
			'<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Done</p></div></li></ul>',
			'<pre class="ql-syntax" spellcheck="false">const a = 1;\n</pre><blockquote>Said</blockquote>',
			'<iframe class="ql-video" frameborder="0" allowfullscreen="true" src="https://example.com/v"></iframe>'
		];
		for (const html of written) {
			expect(safeDescriptionHtml(html)).toBe(html);
		}
	});

	it('keeps plain text as it reads', () => {
		expect(safeDescriptionHtml('Bring 2 < 3 > 1 cans & a brush')).toBe('Bring 2 &lt; 3 &gt; 1 cans & a brush');
		expect(safeDescriptionHtml('')).toBe('');
		expect(safeDescriptionHtml(null)).toBe('');
		expect(safeDescriptionHtml(undefined)).toBe('');
	});

	it('drops scripts and styles with what they hold, and the tags a description has no use for', () => {
		expect(safeDescriptionHtml('<p>a</p><script>run("<p>")</script><p>b</p>')).toBe('<p>a</p><p>b</p>');
		expect(safeDescriptionHtml('<SCRIPT src="https://example.com/x.js"></SCRIPT>b')).toBe('b');
		expect(safeDescriptionHtml('<style>p{}</style>a<script>never closed')).toBe('a');
		expect(safeDescriptionHtml('<svg onload="run()"><title>t</title></svg><form><button>Go</button></form>')).toBe('tGo');
		expect(safeDescriptionHtml('<meta http-equiv="refresh" content="0"><base href="https://example.com">a')).toBe('a');
		expect(safeDescriptionHtml('a<!-- <img src=x> --><!doctype html>b')).toBe('ab');
	});

	it('drops the attributes that run code, however they are written', () => {
		expect(safeDescriptionHtml('<img src="x.png" onerror="run()">')).toBe('<img src="x.png">');
		expect(safeDescriptionHtml('<img/src=x.png/onerror=run()>')).toBe('<img src="x.png/onerror=run()">');
		expect(safeDescriptionHtml('<p ONCLICK=run() title=\'a "b" <c>\'>t</p>')).toBe(
			'<p title="a &quot;b&quot; &lt;c&gt;">t</p>'
		);
		expect(safeDescriptionHtml('<iframe srcdoc="<script>run()</script>"></iframe>')).toBe('<iframe></iframe>');
		expect(safeDescriptionHtml('<img title="a" onload="run()')).toBe('');
	});

	it('closes a frame that is left open, so the rest of the page stays out of it', () => {
		const html = '<iframe src="https://example.com/v">never closed';
		expect(safeDescriptionHtml(html)).toBe('<iframe src="https://example.com/v"></iframe>');
	});

	it('drops an address that is not one of a page, a mail, a phone or an image', () => {
		const refused = [
			'javascript:run()',
			' JavaScript:run()',
			'java\tscript:run()',
			'java&#115;cript:run()',
			'javascript&colon;run()',
			'data:text/html,run',
			'vbscript:run'
		];
		for (const address of refused) {
			expect(safeDescriptionHtml(`<a href="${address}">t</a>`)).toBe('<a>t</a>');
			expect(safeDescriptionHtml(`<iframe src="${address}"></iframe>`)).toBe('<iframe></iframe>');
		}
		expect(safeDescriptionHtml('<img src="data:image/svg+xml;base64,AAAA">')).toBe('<img>');
		expect(safeDescriptionHtml('<a href="data:image/png;base64,AAAA">t</a>')).toBe('<a>t</a>');
	});
});
