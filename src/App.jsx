// react本体、状態を記憶させるフック、特定のタイミングで処理を実行するフック、計算結果をメモ化するフックを読み込む
import React, { useState, useEffect, useMemo } from 'react';
// このコンポーネントに適用するCSSファイルを読み込む
import './App.css';
// グラフ描画ライブラリであるHighchartsの本体を読み込む
import Highcharts from 'highcharts';
// HighchartsをReactで使うためのラッパーコンポーネントを読み込む
import HighchartsReact from 'highcharts-react-official';

// Appコンポーネントの定義
function App() {
  // --- Stateの定義 ---
  // useStateは、[記憶用の箱, 箱を更新する専用ツール] のペアを作成する

  // 都道府県リスト（APIから取得後、不変）
  const [prefectures, setPrefectures] = useState([]);
  // 選択した都道府県コード(番号)を保存する箱（可変）
  const [selectedPrefectures, setSelectedPrefectures] = useState([]);
  // 選択された都道府県の全人口構成データを保存する箱（可変）
  const [populationData, setPopulationData] = useState([]);
  // ユーザーが選択した人口区分ラベル('総人口'など)を保存する箱（可変）
  const [selectedLabel, setSelectedLabel] = useState('総人口');

  // ラジオボタンとして表示する人口区分のリスト
  const populationLabels = ['総人口', '年少人口', '生産年齢人口', '老年人口'];

  // --- Effectの定義 ---
  // このコンポーネントが最初に画面表示された「一度だけ」実行する処理。
  useEffect(() => {
    // 都道府県一覧をAPIから取得するための非同期関数。async: この関数の中では時間のかかる処理をawaitで待つことができる
    const fetchPrefectures = async () => {

      try {
        // 指定したURLにHTTPリクエストを送る。fetch = GETでデータを取得する
        // await: レスポンスが返ってくるまで待つ
        const response = await fetch(
          'https://yumemi-frontend-engineer-codecheck-api.vercel.app/api/v1/prefectures',
          { headers: { 'X-API-KEY': '8FzX5qLmN3wRtKjH7vCyP9bGdEaU4sYpT6cMfZnJ' } }
        );
        // レスポンスの中身をJSONとして解釈して取得。await：処理が完了するまで待つ
        const data = await response.json();
        console.log("都道府県一覧:", data);
        // 取得したデータ(data.result)をprefecturesの箱に保存する。データの変更を検知して再描画される
        setPrefectures(data.result);
      } catch (error) {
        console.error('都道府県データの取得に失敗しました:', error);
      }
    };
    // 定義した上記の非同期関数を実行
    fetchPrefectures();
  }, []); // []の中が空なので、初回レンダリング時のみ実行される


  // --- ハンドラの定義 ---
  // 都道府県コード、都道府県名、チェック状態(true/false)を受け取る非同期関数
  const handleCheckboxChange = async (prefCode, prefName, isChecked) => {
    // 最初に定義した、チェック状態を更新するツール。prevは直前の状態
    setSelectedPrefectures(prev =>
      // 三項演算子。 trueの処理 : falseの処理
      // trueならば、直前の配列に新しい都道府県コードを追加した、新しい配列を返す
      // falseならば、直前の配列から指定された都道府県コードを除外した新しい配列を返す
      isChecked ? [...prev, prefCode] : prev.filter(code => code !== prefCode)
    );

    // チェックが入った場合は人口データを取得(isCheckedがtrueのとき)
    if (isChecked) {
      try {
        const response = await fetch(
          `https://yumemi-frontend-engineer-codecheck-api.vercel.app/api/v1/population/composition/perYear?prefCode=${prefCode}`,
          { headers: { 'X-API-KEY': '8FzX5qLmN3wRtKjH7vCyP9bGdEaU4sYpT6cMfZnJ' } }
        );
        const data = await response.json();
        console.log(`人口データ(${prefName}):`, data);

        // 人口データリストの箱を更新する
        setPopulationData(prev => [
          // ...prev: 直前のpopulationDataの内容をコピー
          ...prev,
          // APIから取得した全人口データ(data.result.data)を県名とセットで追加
          { prefName: prefName, data: data.result.data },
        ]);
      } catch (error) {
        console.error('人口データの取得に失敗しました:', error);
      }
    // チェックが外れた場合は、その都道府県の人口データをpopulationDataから削除
    } else {
      setPopulationData(prev => prev.filter(d => d.prefName !== prefName));
    }
  };

  // ラジオボタンが変更されたときに実行される関数
  const handleLabelChange = (event) => {
    // 選択された人口区分ラベルの箱を、ラジオボタンの値(event.target.value)で更新する
    setSelectedLabel(event.target.value);
  };

  // --- メモ化された計算結果 ---

  // グラフのオプション(設計図)を計算する。
  // useMemo(() => { ... }, [populationData, selectedLabel]);という形
  // [populationData, selectedLabel]が変更されたときだけ実行される
  const graphOptions = useMemo(() => {
    // グラフに表示する系列データ(折れ線)を作成する
    const series = populationData.map(d => {
      // その県の全人口データの中から、現在選択されているラベルに一致するデータを探す
      const targetData = d.data.find(item => item.label === selectedLabel);
      // Highchartsが理解できる形式 {name, data} に変換する
      return {
        name: d.prefName,
        // 人口データの中からvalue(人口数)だけを抜き出して配列にする
        data: targetData ? targetData.data.map(item => item.value) : [],
      };
    });

    // グラフのX軸のカテゴリ(年度)を作成する
    const categories = populationData.length > 0
      // 最初の県のデータから、選択されているラベルの年度リストを取得する
      // ?.を使って、データが存在しない場合でもエラーにならないようにする
      ? populationData[0].data.find(item => item.label === selectedLabel)?.data.map(item => item.year.toString()) || []
      : [];

    // Highchartsに渡す最終的な設計図オブジェクトを返す
    return {
      title: { text: `${selectedLabel}推移` },
      xAxis: {
        categories: categories,
        title: { text: '年度' },
      },
      yAxis: {
        title: { text: '人口数' },
      },
      // チェックされた都道府県ごとに、nameとdataを設定したオブジェクトを生成し、series配列に追加
      series: series,
    };
  }, [populationData, selectedLabel]);

  // --- レンダリング(画面表示) ---

  return (
    // 大きく分けて3つの構成。タイトル、都道府県リスト、グラフ表示エリア
    <div className="container">
      <h3>都道府県別 人口推移グラフ</h3>
      <div className="prefecture-list">
        {/* 都道府県リストをループ処理して表示。配列の各要素分だけJSXを生成 */}
        {prefectures.map(pref => (
          <div key={pref.prefCode} className="prefecture-item">
            <input
              type="checkbox"
              id={`pref-${pref.prefCode}`}
              // onChange:チェックボックスの状態が変わったときにhandleCheckboxChangeを呼び出す
              onChange={e =>
                handleCheckboxChange(pref.prefCode, pref.prefName, e.target.checked)
              }
            />
            <label htmlFor={`pref-${pref.prefCode}`}>{pref.prefName}</label>
          </div>
        ))}
      </div>

      {/* 人口区分選択ラジオボタンのリスト */}
      <div className="population-labels">
        {populationLabels.map(label => (
          <div key={label} className="label-item">
            <input
              type="radio"
              id={label}
              name="populationLabel"
              value={label}
              // 現在選択中のラベルならチェック状態にする
              checked={selectedLabel === label}
              // ラジオボタンの状態が変わったときにhandleLabelChangeを呼び出す
              onChange={handleLabelChange}
            />
            <label htmlFor={label}>{label}</label>
          </div>
        ))}
      </div>

      <div className="graph-container">
        {/* データがある時だけグラフを表示する */}
        {populationData.length > 0 && (
          // グラフ描画ライブラリのコンポーネント
          <HighchartsReact
            highcharts={Highcharts}
            // useMemoでメモ化されたグラフの設計図を渡す
            options={graphOptions}
            // コンポーネントに固定の名前を与えるためのキーを追加
            key="highcharts-graph"
          />
        )}
      </div>
    </div>
  );
}

// このAppコンポーネントを他のファイルでも使えるように公開する
export default App;