const { test } = require('node:test');
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync(require.resolve('../App/Components_New/AddVariantCard.js'), 'utf8');
const noop = () => {};
for (const image of ['none', 'upload failed', 'link failed', 'saved']) {
  test('variant saved once with image ' + image, async () => {
    const posts = [], alerts = [];
    const env = {
      savingVariant: { current: false }, Storage: { getData: async () => 'admin' },
      imageUrl: ['link failed','saved'].includes(image) ? '/local.png' : '',
      fileInfo: image === 'upload failed' ? {} : null,
      productData: { productid: 'p' }, weightUnit: 'kg',
      API: {
        UPLOAD: async () => { throw Error('upload'); },
        POST: async (path, data) => {
          posts.push([path,data]);
          if (path === 'ProductVariant') return {
            message: 'Product variant created successfully.', variant: { variantid: 'v' }
          };
          if (image === 'link failed') throw Error('link');
        }
      },
      Alert: { alert: (...args) => alerts.push(args) },
      setLoading: noop, setFormData: noop, setImageUrl: noop, setFileInfo: noop,
      setWeightUnit: noop, setImageUri: noop, toggleModal: noop,
      convertWeightToKg: noop, variantDiscount: noop, getUserFacingErrorMessage: e => e.message
    };
    const save = new Function(...Object.keys(env), source.slice(source.indexOf('const InsertNewVariant ='),
      source.indexOf('const handleSubmit =')) + ';return InsertNewVariant')(...Object.values(env));
    await Promise.all([save({stockquantity:5}),save({stockquantity:5})]);
    assert.deepEqual(posts.map(x => x[0]), env.imageUrl ? ['ProductVariant','ProductImages'] : ['ProductVariant']);
    assert.equal(posts[0][1].stockquantity,5);
    assert.equal(alerts.length,1);
    assert.equal(alerts[0][0],'Variant saved');
    assert.equal(alerts[0][1].includes('image'),image.endsWith('failed'));
    assert.equal(env.savingVariant.current,false);
  });
}
