export type ProblemSource = 'striver' | 'codeforces';

export interface StriverProblem {
  id: string;
  day: number;
  index: number;
  title: string;
  source: 'striver';
}

export interface CodeforcesSlot {
  id: string;
  day: number;
  index: number;
  tag: string;
  ratingRange: string;
  minRating: number;
  maxRating: number;
  url: string;
  source: 'codeforces';
}

export interface DaySchedule {
  day: number;
  title: string;
  note?: string;
  striver: StriverProblem[];
  codeforces: CodeforcesSlot[];
}

function makeCfUrl(tag: string, minRating: number, maxRating: number): string {
  return `https://codeforces.com/problemset?tags=${encodeURIComponent(tag)}&minRating=${minRating}&maxRating=${maxRating}`;
}

function buildDay(
  day: number,
  title: string,
  striverTitles: string[],
  cfSpecs: Array<[string, number, number]>,
  note?: string
): DaySchedule {
  const padDay = String(day).padStart(2, '0');
  return {
    day,
    title,
    note,
    striver: striverTitles.map((t, i) => ({
      id: `d${padDay}-s${String(i + 1).padStart(2, '0')}`,
      day,
      index: i + 1,
      title: t,
      source: 'striver',
    })),
    codeforces: cfSpecs.map(([tag, minR, maxR], i) => ({
      id: `d${padDay}-cf${String(i + 1).padStart(2, '0')}`,
      day,
      index: i + 1,
      tag,
      ratingRange: `${minR}–${maxR}`,
      minRating: minR,
      maxRating: maxR,
      url: makeCfUrl(tag, minR, maxR),
      source: 'codeforces',
    })),
  };
}

export const SCHEDULE: DaySchedule[] = [
  buildDay(
    1,
    'Sorting, Arrays',
    [
      'Selection Sort',
      'Bubble Sort',
      'Insertion Sort',
      'Merge Sort',
      'Recursive Bubble Sort',
      'Recursive Insertion Sort',
      'Quick Sort',
      'Largest Element in an Array',
      'Second Largest Element in an Array without sorting',
      'Check if the array is sorted',
    ],
    [
      ['implementation', 800, 1000],
      ['sortings', 800, 1000],
    ]
  ),
  buildDay(
    2,
    'Arrays',
    [
      'Remove duplicates from Sorted array',
      'Left Rotate an array by one place',
      'Left rotate an array by D places',
      'Move Zeros to end',
      'Linear Search',
      'Find the Union',
      'Find missing number in an array',
      'Maximum Consecutive Ones',
      'Find the number that appears once, and other numbers twice',
      'Longest subarray with given sum K (positives)',
    ],
    [
      ['math', 800, 1000],
      ['implementation', 800, 1000],
    ]
  ),
  buildDay(
    3,
    'Arrays',
    [
      'Longest subarray with sum K (Positives + Negatives)',
      '2Sum Problem',
      "Sort an array of 0's 1's and 2's",
      'Majority Element (>n/2 times)',
      "Kadane's Algorithm, maximum subarray sum",
      'Print subarray with maximum subarray sum (extended version of above problem)',
      'Stock Buy and Sell',
      'Rearrange the array in alternating positive and negative items',
      'Next Permutation',
      'Leaders in an Array problem',
    ],
    [
      ['greedy', 800, 1000],
      ['constructive algorithms', 800, 1000],
    ]
  ),
  buildDay(
    4,
    'Arrays',
    [
      'Longest Consecutive Sequence in an Array',
      'Set Matrix Zeros',
      'Rotate Matrix by 90 degrees',
      'Print the matrix in spiral manner',
      'Count subarrays with given sum',
      "Pascal's Triangle",
      'Majority Element (n/3 times)',
      '3-Sum Problem',
      '4-Sum Problem',
      'Largest Subarray with 0 Sum',
    ],
    [
      ['implementation', 1000, 1200],
      ['math', 1000, 1200],
    ]
  ),
  buildDay(
    5,
    'Arrays, Binary Search',
    [
      'Count number of subarrays with given xor K',
      'Merge Overlapping Subintervals',
      'Merge two sorted arrays without extra space',
      'Find the repeating and missing number',
      'Count Inversions',
      'Reverse Pairs',
      'Maximum Product Subarray',
      'Binary Search to find X in sorted array',
      'Implement Lower Bound',
      'Implement Upper Bound',
    ],
    [
      ['two pointers', 800, 1000],
      ['data structures', 800, 1000],
    ]
  ),
  buildDay(
    6,
    'Binary Search',
    [
      'Search Insert Position',
      'Floor/Ceil in Sorted Array',
      'Find the first or last occurrence of a given number in a sorted array',
      'Count occurrences of a number in a sorted array with duplicates',
      'Search in Rotated Sorted Array I',
      'Search in Rotated Sorted Array II',
      'Find minimum in Rotated Sorted Array',
      'Find out how many times has an array been rotated',
      'Single element in a Sorted Array',
      'Find peak element',
    ],
    [
      ['binary search', 800, 1000],
      ['brute force', 800, 1000],
    ]
  ),
  buildDay(
    7,
    'Binary Search on Answers',
    [
      'Find square root of a number in log n',
      'Find the Nth root of a number using binary search',
      'Koko Eating Bananas',
      'Minimum days to make M bouquets',
      'Find the smallest Divisor',
      'Capacity to Ship Packages within D Days',
      'Kth Missing Positive Number',
      'Aggressive Cows',
      'Book Allocation Problem',
      'Split array - Largest Sum',
    ],
    [
      ['binary search', 1000, 1200],
      ['math', 1000, 1200],
    ]
  ),
  buildDay(
    8,
    'Binary Search, Arrays on Matrix',
    [
      "Painter's partition",
      'Minimize Max Distance to Gas Station',
      'Median of 2 sorted arrays',
      'Kth element of 2 sorted arrays',
      "Find the row with maximum number of 1's",
      'Search in a 2D matrix',
      'Search in a row and column wise sorted matrix',
      'Find Peak Element (2D Matrix)',
      'Matrix Median',
      'Remove outermost Paranthesis',
    ],
    [
      ['implementation', 1000, 1200],
      ['greedy', 1000, 1200],
    ]
  ),
  buildDay(
    9,
    'Strings',
    [
      'Reverse words in a given string / Palindrome Check',
      'Largest odd number in a string',
      'Longest Common Prefix',
      'Isomorphic String',
      'check whether one string is a rotation of another',
      'Check if two strings are anagram of each other',
      'Sort Characters by frequency',
      'Maximum Nesting Depth of Paranthesis',
      'Roman Number to Integer and vice versa',
      'Implement Atoi',
    ],
    [
      ['strings', 800, 1000],
      ['implementation', 800, 1000],
    ]
  ),
  buildDay(
    10,
    'Strings, Linked List',
    [
      'Count Number of Substrings',
      'Longest Palindromic Substring [Do it without DP]',
      'Sum of Beauty of all substring',
      'Reverse Every Word in A String',
      'Introduction to LinkedList, learn about struct, and how is node represented',
      'Inserting a node in LinkedList',
      'Deleting a node in LinkedList',
      'Find the length of the linkedlist [learn traversal]',
      'Search an element in the LL',
      'Introduction to DLL, learn about struct, and how is node represented',
    ],
    [
      ['strings', 1000, 1200],
      ['two pointers', 1000, 1200],
    ]
  ),
  buildDay(
    11,
    'Linked List',
    [
      'Insert a node in DLL',
      'Delete a node in DLL',
      'Reverse a DLL',
      'Middle of a LinkedList [TortoiseHare Method]',
      'Reverse a LinkedList [Iterative]',
      'Reverse a LL [Recursive]',
      'Detect a loop in LL',
      'Find the starting point in LL',
      'Length of Loop in LL',
      'Check if LL is palindrome or not',
    ],
    [
      ['implementation', 800, 1000],
      ['data structures', 800, 1000],
    ]
  ),
  buildDay(
    12,
    'Linked List',
    [
      'Segrregate odd and even nodes in LL',
      'Remove Nth node from the back of the LL',
      'Delete the middle node of LL',
      'Sort LL',
      "Sort a LL of 0's 1's and 2's by changing links",
      'Find the intersection point of Y LL',
      'Add 1 to a number represented by LL',
      'Add 2 numbers in LL',
      'Delete all occurrences of a key in DLL',
      'Find pairs with given sum in DLL',
    ],
    [
      ['implementation', 1000, 1200],
      ['data structures', 1000, 1200],
    ]
  ),
  buildDay(
    13,
    'Linked List, Recursion',
    [
      'Remove duplicates from sorted DLL',
      'Reverse LL in group of given size K',
      'Rotate a LL',
      'Flattening of LL',
      'Clone a Linked List with random and next pointer',
      'Recursive Implementation of atoi()',
      'Pow(x, n)',
      'Count Good numbers',
      'Sort a stack using recursion',
      'Reverse a stack using recursion',
    ],
    [
      ['brute force', 1000, 1200],
      ['dfs and similar', 800, 1000],
    ]
  ),
  buildDay(
    14,
    'Recursion',
    [
      'Generate all binary strings',
      'Generate Paranthesis',
      'Print all subsequences/Power Set',
      'Learn All Patterns of Subsequences (Theory)',
      'Count all subsequences with sum K',
      'Check if there exists a subsequence with sum K',
      'Combination Sum',
      'Combination Sum-II',
      'Subset Sum-I',
      'Subset Sum-II',
    ],
    [
      ['brute force', 1000, 1200],
      ['math', 1000, 1200],
    ]
  ),
  buildDay(
    15,
    'Recursion',
    [
      'Combination Sum - III',
      'Letter Combinations of a Phone number',
      'Palindrome Partitioning',
      'Word Search',
      'N Queen',
      'Rat in a Maze',
      'Word Break',
      'M Coloring Problem',
      'Sudoko Solver',
      'Expression Add Operators',
    ],
    [
      ['dfs and similar', 1000, 1200],
      ['implementation', 1200, 1400],
    ]
  ),
  buildDay(
    16,
    'Bit Manipulation',
    [
      'Introduction to Bit Manipulation [Theory]',
      'Check if the i-th bit is set or not',
      'Check if a number is odd or not',
      'Check if a number is power of 2 or not',
      'Count the number of set bits',
      'Set/Unset the rightmost unset bit',
      'Swap two numbers',
      'Divide two integers without using multiplication, division and mod operator',
      'Count number of bits to be flipped to convert A to B',
      'Find the number that appears odd number of times',
    ],
    [
      ['bitmasks', 800, 1000],
      ['math', 800, 1000],
    ]
  ),
  buildDay(
    17,
    'Bit Manipulation, Stack',
    [
      'Power Set',
      'Find xor of numbers from L to R',
      'Find the two numbers appearing odd number of times',
      'Print Prime Factors of a Number',
      'All Divisors of a Number',
      'Sieve of Eratosthenes',
      'Find Prime Factorisation of a Number using Sieve',
      'Power(n, x)',
      'Implement Stack using Arrays',
      'Implement Queue using Arrays',
    ],
    [
      ['bitmasks', 1000, 1200],
      ['math', 1000, 1200],
    ]
  ),
  buildDay(
    18,
    'Stack',
    [
      'Implement Stack using Queue',
      'Implement Queue using Stack',
      'Implement stack using Linkedlist',
      'Implement queue using Linkedlist',
      'Check for balanced paranthesis',
      'Implement Min Stack',
      'Infix to Postfix Conversion using Stack',
      'Prefix to Infix Conversion',
      'Prefix to Postfix Conversion',
      'Postfix to Prefix Conversion',
    ],
    [
      ['data structures', 800, 1000],
      ['greedy', 800, 1000],
    ]
  ),
  buildDay(
    19,
    'Stack',
    [
      'Postfix to Infix',
      'Convert Infix To Prefix Notation',
      'Next Greater Element',
      'Next Greater Element 2',
      'Next Smaller Element',
      'Number of NGEs to the right',
      'Trapping Rainwater',
      'Sum of subarray minimums',
      'Asteroid Collision',
      'Sum of subarray ranges',
    ],
    [
      ['data structures', 1000, 1200],
      ['two pointers', 1000, 1200],
    ]
  ),
  buildDay(
    20,
    'Stack, Sliding Window',
    [
      'Remove k Digits',
      'Largest rectangle in a histogram',
      'Maximal Rectangles',
      'Sliding Window maximum',
      'Stock span problem',
      'Celebrity Problem',
      'LRU cache (IMPORTANT)',
      'LFU cache',
      'Longest Substring Without Repeating Characters',
    ],
    [
      ['greedy', 1000, 1200],
      ['implementation', 1000, 1200],
    ]
  ),
  buildDay(
    21,
    'Sliding Window',
    [
      'Max Consecutive Ones III',
      'Fruit Into Baskets',
      'Longest Repeating Character Replacement',
      'Binary Subarrays With Sum',
      'Count Number of Nice Subarrays',
      'Number of Substrings Containing All Three Characters',
      'Maximum Points You Can Obtain from Cards',
      'Longest Substring with At Most K Distinct Characters',
      'Subarrays with K Different Integers',
    ],
    [
      ['two pointers', 1000, 1200],
      ['strings', 1000, 1200],
    ]
  ),
  buildDay(
    22,
    'Sliding Window, Heaps',
    [
      'Minimum Window Substring',
      'Minimum Window Subsequence',
      'Introduction to Priority Queues using Binary Heaps',
      'Min Heap and Max Heap Implementation',
      'Check if an array represents a min-heap or not',
      'Convert min Heap to max Heap',
      'Kth largest element in an array [use priority queue]',
      'Kth smallest element in an array [use priority queue]',
      'Sort K sorted array',
    ],
    [
      ['two pointers', 1200, 1400],
      ['data structures', 1000, 1200],
    ]
  ),
  buildDay(
    23,
    'Heaps',
    [
      'Merge M sorted Lists',
      'Replace each array element by its corresponding rank',
      'Task Scheduler',
      'Hands of Straights',
      'Design Twitter',
      'Connect n ropes with minimal cost',
      'Kth largest element in a stream of running integers',
      'Maximum Sum Combination',
      'Find Median from Data Stream',
    ],
    [
      ['data structures', 1200, 1400],
      ['greedy', 1200, 1400],
    ]
  ),
  buildDay(
    24,
    'Heaps, Greedy',
    [
      'K most frequent elements',
      'Assign Cookies',
      'Fractional Knapsack Problem',
      'Greedy algorithm to find minimum number of coins',
      'Lemonade Change',
      'Valid Paranthesis Checker',
      'N meetings in one room',
      'Jump Game',
      'Jump Game 2',
    ],
    [
      ['greedy', 800, 1000],
      ['math', 1000, 1200],
    ]
  ),
  buildDay(
    25,
    'Greedy, Trees',
    [
      'Minimum number of platforms required for a railway',
      'Job sequencing Problem',
      'Candy',
      'Program for Shortest Job First (or SJF) CPU Scheduling',
      'Program for Page Replacement Algorithms',
      'Insert Interval',
      'Merge Intervals',
      'Non-overlapping Intervals',
      'Introduction to Trees',
    ],
    [
      ['greedy', 1000, 1200],
      ['sortings', 1000, 1200],
    ]
  ),
  buildDay(
    26,
    'Trees',
    [
      'Binary Tree Representation in C++',
      'Binary Tree Representation in Java',
      'Binary Tree Traversals in Binary Tree',
      'Preorder Traversal of Binary Tree',
      'Inorder Traversal of Binary Tree',
      'Post-order Traversal of Binary Tree',
      'Level order Traversal / Level order traversal in spiral form',
      'Iterative Preorder Traversal of Binary Tree',
      'Iterative Inorder Traversal of Binary Tree',
    ],
    [
      ['trees', 800, 1000],
      ['dfs and similar', 800, 1000],
    ]
  ),
  buildDay(
    27,
    'Trees',
    [
      'Post-order Traversal of Binary Tree using 2 stack',
      'Post-order Traversal of Binary Tree using 1 stack',
      'Preorder, Inorder, and Postorder Traversal in one Traversal',
      'Height of a Binary Tree',
      'Check if the Binary tree is height-balanced or not',
      'Diameter of Binary Tree',
      'Maximum path sum',
      'Check if two trees are identical or not',
      'Zig Zag Traversal of Binary Tree',
    ],
    [
      ['trees', 1000, 1200],
      ['dfs and similar', 1000, 1200],
    ]
  ),
  buildDay(
    28,
    'Trees',
    [
      'Boundary Traversal of Binary Tree',
      'Vertical Order Traversal of Binary Tree',
      'Top View of Binary Tree',
      'Bottom View of Binary Tree',
      'Right/Left View of Binary Tree',
      'Symmetric Binary Tree',
      'Root to Node Path in Binary Tree',
      'LCA in Binary Tree',
      'Maximum width of a Binary Tree',
    ],
    [
      ['trees', 1000, 1200],
      ['implementation', 1200, 1400],
    ]
  ),
  buildDay(
    29,
    'Trees',
    [
      'Check for Children Sum Property',
      'Print all the Nodes at a distance of K in a Binary Tree',
      'Minimum time taken to BURN the Binary Tree from a Node',
      'Count total Nodes in a COMPLETE Binary Tree',
      'Requirements needed to construct a Unique Binary Tree | Theory',
      'Construct Binary Tree from inorder and preorder',
      'Construct the Binary Tree from Postorder and Inorder Traversal',
      'Serialize and deserialize Binary Tree',
      'Morris Preorder Traversal of a Binary Tree',
    ],
    [
      ['trees', 1200, 1400],
      ['dfs and similar', 1200, 1400],
    ]
  ),
  buildDay(
    30,
    'Trees, BST',
    [
      'Morris Inorder Traversal of a Binary Tree',
      'Flatten Binary Tree to LinkedList',
      'Introduction to Binary Search Tree',
      'Search in a Binary Search Tree',
      'Find Min/Max in BST',
      'Ceil in a Binary Search Tree',
      'Floor in a Binary Search Tree',
      'Insert a given Node in Binary Search Tree',
      'Delete a Node in Binary Search Tree',
    ],
    [
      ['trees', 800, 1000],
      ['math', 1200, 1400],
    ]
  ),
  buildDay(
    31,
    'BST',
    [
      'Find K-th smallest/largest element in BST',
      'Check if a tree is a BST or BT',
      'LCA in Binary Search Tree',
      'Construct a BST from a preorder traversal',
      'Inorder Successor/Predecessor in BST',
      "Merge 2 BST's",
      'Two Sum In BST | Check if there exists a pair with Sum K',
      'Recover BST | Correct BST with two nodes swapped',
      'Largest BST in Binary Tree',
    ],
    [
      ['trees', 1200, 1400],
      ['data structures', 1200, 1400],
    ]
  ),
  buildDay(
    32,
    'Graphs',
    [
      'Graph and Types',
      'Graph Representation | C++',
      'Graph Representation | Java',
      'Connected Components | Logic Explanation',
      'BFS',
      'DFS',
      'Number of provinces (leetcode)',
      'Connected Components Problem in Matrix',
      'Rotten Oranges',
    ],
    [
      ['graphs', 800, 1000],
      ['dfs and similar', 800, 1000],
    ]
  ),
  buildDay(
    33,
    'Graphs',
    [
      'Flood fill',
      'Cycle Detection in unirected Graph (bfs)',
      'Cycle Detection in undirected Graph (dfs)',
      '0/1 Matrix (Bfs Problem)',
      'Surrounded Regions (dfs)',
      'Number of Enclaves [flood fill implementation - multisource]',
      'Word ladder - 1',
      'Word ladder - 2',
      'Number of Distinct Islands [dfs multisource]',
    ],
    [
      ['graphs', 1000, 1200],
      ['shortest paths', 1000, 1200],
    ]
  ),
  buildDay(
    34,
    'Graphs',
    [
      'Bipartite Graph (DFS)',
      'Cycle Detection in Directed Graph (DFS)',
      'Topo Sort',
      "Kahn's Algorithm",
      'Cycle Detection in Directed Graph (BFS)',
      'Course Schedule - I',
      'Course Schedule - II',
      'Find eventual safe states',
      'Alien dictionary',
    ],
    [
      ['graphs', 1000, 1200],
      ['dfs and similar', 1000, 1200],
    ]
  ),
  buildDay(
    35,
    'Graphs (Shortest Paths)',
    [
      'Shortest Path in UG with unit weights',
      'Shortest Path in DAG',
      "Djisktra's Algorithm",
      "Why priority Queue is used in Djisktra's Algorithm",
      'Shortest path in a binary maze',
      'Path with minimum effort',
      'Cheapest flights within k stops',
      'Network Delay time',
      'Number of ways to arrive at destination',
    ],
    [
      ['shortest paths', 1200, 1400],
      ['graphs', 1200, 1400],
    ]
  ),
  buildDay(
    36,
    'Graphs (Shortest Paths, MST)',
    [
      'Minimum steps to reach end from start by performing multiplication and mod operations with array elements',
      'Bellman Ford Algorithm',
      'Floyd Warshal Algorithm',
      'Find the city with the smallest number of neighbors in a threshold distance',
      'Minimum Spanning Tree',
      "Prim's Algorithm",
      'Disjoint Set [Union by Rank]',
      'Disjoint Set [Union by Size]',
      "Kruskal's Algorithm",
    ],
    [
      ['dsu', 1200, 1400],
      ['shortest paths', 1400, 1600],
    ]
  ),
  buildDay(
    37,
    'Graphs (DSU, Advanced)',
    [
      'Number of operations to make network connected',
      'Most stones removed with same rows or columns',
      'Accounts merge',
      'Number of island II',
      'Making a Large Island',
      'Swim in rising water',
      'Bridges in Graph',
      'Articulation Point',
      "Kosaraju's Algorithm",
    ],
    [
      ['dsu', 1200, 1400],
      ['graphs', 1400, 1600],
    ]
  ),
  buildDay(
    38,
    'DP',
    [
      'Dynamic Programming Introduction',
      'Climbing Stars',
      'Frog Jump(DP-3)',
      'Frog Jump with k distances(DP-4)',
      'Maximum sum of non-adjacent elements (DP 5)',
      'House Robber (DP 6)',
      "Ninja's Training (DP 7)",
      'Grid Unique Paths : DP on Grids (DP 8)',
      'Grid Unique Paths 2 (DP 9)',
    ],
    [
      ['dp', 800, 1000],
      ['math', 1000, 1200],
    ]
  ),
  buildDay(
    39,
    'DP',
    [
      'Minimum path sum in Grid (DP 10)',
      'Minimum path sum in Triangular Grid (DP 11)',
      'Minimum/Maximum Falling Path Sum (DP-12)',
      '3-d DP : Ninja and his friends (DP-13)',
      'Subset sum equal to target (DP- 14)',
      'Partition Equal Subset Sum (DP- 15)',
      'Partition Set Into 2 Subsets With Min Absolute Sum Diff (DP- 16)',
      'Count Subsets with Sum K (DP - 17)',
      'Count Partitions with Given Difference (DP - 18)',
    ],
    [
      ['dp', 1000, 1200],
      ['greedy', 1000, 1200],
    ]
  ),
  buildDay(
    40,
    'DP',
    [
      'Minimum Coins (DP - 20)',
      'Target Sum (DP - 21)',
      'Coin Change 2 (DP - 22)',
      'Unbounded Knapsack (DP - 23)',
      'Rod Cutting Problem | (DP - 24)',
      'Longest Common Subsequence | (DP - 25)',
      'Print Longest Common Subsequence | (DP - 26)',
      'Longest Common Substring | (DP - 27)',
    ],
    [
      ['dp', 1200, 1400],
      ['strings', 1200, 1400],
    ],
    '8 unique Striver problems; "Assign Cookies" (DP-19) is already scheduled on Day 24.'
  ),
  buildDay(
    41,
    'DP on Strings',
    [
      'Longest Palindromic Subsequence | (DP-28)',
      'Minimum insertions to make string palindrome | DP-29',
      'Minimum Insertions/Deletions to Convert String | (DP- 30)',
      'Shortest Common Supersequence | (DP - 31)',
      'Distinct Subsequences| (DP-32)',
      'Edit Distance | (DP-33)',
      'Wildcard Matching | (DP-34)',
      'Best Time to Buy and Sell Stock |(DP-35)',
      'Buy and Sell Stock - II|(DP-36)',
    ],
    [
      ['dp', 1200, 1400],
      ['strings', 1200, 1400],
    ]
  ),
  buildDay(
    42,
    'DP on Stocks, LIS',
    [
      'Buy and Sell Stocks III|(DP-37)',
      'Buy and Stock Sell IV |(DP-38)',
      'Buy and Sell Stocks With Cooldown|(DP-39)',
      'Buy and Sell Stocks With Transaction Fee|(DP-40)',
      'Longest Increasing Subsequence |(DP-41)',
      'Printing Longest Increasing Subsequence|(DP-42)',
      'Longest Increasing Subsequence |(DP-43)',
      'Largest Divisible Subset|(DP-44)',
      'Longest String Chain|(DP-45)',
    ],
    [
      ['dp', 1200, 1400],
      ['data structures', 1200, 1400],
    ]
  ),
  buildDay(
    43,
    'DP on LIS, MCM',
    [
      'Longest Bitonic Subsequence |(DP-46)',
      'Number of Longest Increasing Subsequences|(DP-47)',
      'Matrix Chain Multiplication|(DP-48)',
      'Matrix Chain Multiplication | Bottom-Up|(DP-49)',
      'Minimum Cost to Cut the Stick|(DP-50)',
      'Burst Balloons|(DP-51)',
      'Evaluate Boolean Expression to True|(DP-52)',
      'Palindrome Partitioning - II|(DP-53)',
      'Partition Array for Maximum Sum|(DP-54)',
    ],
    [
      ['dp', 1400, 1600],
      ['math', 1200, 1400],
    ]
  ),
  buildDay(
    44,
    'DP on Squares, Tries',
    [
      "Maximum Rectangle Area with all 1's|(DP-55)",
      'Count Square Submatrices with All Ones|(DP-56)',
      'Implement TRIE | INSERT | SEARCH | STARTSWITH',
      'Implement Trie - 2 (Prefix Tree)',
      'Longest String with All Prefixes',
      'Number of Distinct Substrings in a String',
      'Bit PreRequisites for TRIE Problems',
      'Maximum XOR of two numbers in an array',
      'Maximum XOR With an Element From Array',
    ],
    [
      ['dp', 1400, 1600],
      ['strings', 1200, 1400],
    ]
  ),
  buildDay(
    45,
    'Advanced Strings',
    [
      'Minimum number of bracket reversals needed to make an expression balanced',
      'Count and say',
      'Hashing In Strings | Theory',
      'Rabin Karp',
      'Z-Function',
      'KMP algo / LPS(pi) array',
      'Shortest Palindrome',
      'Longest happy prefix',
      'Count palindromic subsequence in given string',
    ],
    [
      ['strings', 1400, 1600],
      ['hashing', 1400, 1600],
    ]
  ),
];

export const TOTAL_STRIVER = SCHEDULE.reduce((acc, d) => acc + d.striver.length, 0); // 423
export const TOTAL_CF = SCHEDULE.reduce((acc, d) => acc + d.codeforces.length, 0); // 90
export const TOTAL_PROBLEMS = TOTAL_STRIVER + TOTAL_CF; // 513
export const TOTAL_DAYS = SCHEDULE.length; // 45
