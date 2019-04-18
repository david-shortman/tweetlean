import { Component, Input } from '@angular/core';
import { Sort } from '@angular/material';
import abortionTweets from '../assets/master_abortion_classified.json';
import donaldTrumpTweets from '../assets/master_donald_trump_tweets_classified.json';
import aocTweets from '../assets/master_AOC_classified.json';

export interface Tweet {
  id: string,
  class: string,
  text: string
}

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {

  sortedData: Tweet[];
  pagedData: Tweet[];
  pageSize = 20;
  pageSizeOptions = [20, 50, 100];
  pageIndex = 0;
  tweetlists = [
    {
      name: "Donald Trump",
      value: "donald trump"
    },
    {
      name: "Abortion",
      value: "abortion"
    },
    {
      name: "AOC",
      value: "aoc"
    }
  ];
  selectedTweetlist = "";
  selectedTweets = new Array<Tweet>();

  constructor() {
    this.sortedData = this.tweets.slice();
    this.updateTable({ pageIndex: 0, pageSize: this.pageSize });
  }

  filterTweets = function () {
    return this.selectedTweets.filter((tweet) => {
      return tweet.class != "irrelevant";
    });
  }

  tweets: Tweet[] = this.filterTweets();
  tableLength = this.tweets.length;

  tweetsSelectionChange() {
    console.log(this.selectedTweetlist);
    switch (this.selectedTweetlist) {
      case "donald trump":
        this.selectedTweets = donaldTrumpTweets;
        break;
      case "abortion":
        this.selectedTweets = abortionTweets;
        break;
      case "aoc":
        this.selectedTweets = aocTweets;
        break;
      default:
        break;
    }
    this.tweets = this.filterTweets();
    this.sortedData = this.tweets;
    this.pageIndex = 0;
    this.tableLength = this.tweets.length;
    this.updateTable({ pageIndex: this.pageIndex, pageSize: this.pageSize });
  }

  updateTable(e) {
    this.pageIndex = e.pageIndex;
    let reducedData = new Array<Tweet>();
    let startIndex = this.pageIndex * e.pageSize;
    let endIndex = startIndex + e.pageSize + 1;
    for (let i = startIndex; i < this.tableLength && i < endIndex; i++) {
      reducedData.push(this.sortedData[i]);
    }
    this.pagedData = reducedData;
  }

  sortData(sort: Sort) {
    const data = this.tweets.slice();
    if (!sort.active || sort.direction === '') {
      this.sortedData = data;
      return;
    }

    this.sortedData = data.sort((a, b) => {
      const isAsc = sort.direction === 'asc';
      switch (sort.active) {
        case 'class': return compare(a.class, b.class, isAsc);
        default: return 0;
      }
    });
    this.updateTable({ pageIndex: this.pageIndex, pageSize: this.pageSize });
  }
}

function compare(a: number | string, b: number | string, isAsc: boolean) {
  return (a < b ? -1 : 1) * (isAsc ? 1 : -1);
}
