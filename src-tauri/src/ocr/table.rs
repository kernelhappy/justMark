pub struct Word {
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    pub text: String,
}

// Narrow scope: rectangular tables with one line per cell and clear gutters.
// WinRT may return whole columns before the next column, so ignore reading order.
pub fn tsv(mut words: Vec<Word>) -> String {
    if words.is_empty() {
        return String::new();
    }
    words.sort_by(|a, b| a.h.total_cmp(&b.h));
    let height = words[words.len() / 2].h.max(1.);
    words.sort_by(|a, b| a.x.total_cmp(&b.x));
    let mut columns = Vec::new();
    let mut right = f32::NEG_INFINITY;
    for word in &words {
        if word.x - right > height * 0.9 {
            columns.push(word.x);
        }
        right = right.max(word.x + word.w);
    }
    let center = |w: &Word| w.y + w.h / 2.;
    words.sort_by(|a, b| center(a).total_cmp(&center(b)));
    let mut rows: Vec<Vec<Word>> = Vec::new();
    let mut top = f32::NEG_INFINITY;
    for word in words {
        if center(&word) - top > height * 0.7 {
            top = center(&word);
            rows.push(Vec::new());
        }
        rows.last_mut().unwrap().push(word);
    }
    let mut output = String::new();
    for mut row in rows {
        row.sort_by(|a, b| a.x.total_cmp(&b.x));
        let mut cells = vec![String::new(); columns.len()];
        for word in row {
            let i = columns.partition_point(|&x| x <= word.x) - 1;
            if !cells[i].is_empty() {
                cells[i].push(' ');
            }
            cells[i].push_str(&word.text);
        }
        output.push_str(&cells.join("\t"));
        output.push('\n');
    }
    output
}

#[test]
fn unordered_words_and_missing_cells() {
    let word = |x: f32, y: f32, text: &str| Word {
        x,
        y,
        w: 15.,
        h: 10.,
        text: text.into(),
    };
    let data = vec![
        word(120., 20., "2"),
        word(0., 0., "New"),
        word(20., 1., "item"),
        word(60., 0., "Qty"),
        word(0., 20., "Lamp"),
    ];
    assert_eq!(tsv(data), "New item\tQty\t\nLamp\t\t2\n");
    assert_eq!(tsv(vec![]), "");
}
